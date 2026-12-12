"""Business autonomy (phase 6): agent scorecards and run reviews, autonomy promotions, model routes, AI costs and
cross-department workflows. The owner and read-only users read; the owner reviews, promotes, routes and starts."""

from datetime import date

from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from autonomy import costs, services, workflows
from autonomy.models import AgentEvaluation, ModelRoute, Promotion, RunReview, WorkflowRun
from governance.audit import record
from governance.models import Agent, ChangeRecord
from orchestration.claude import PRICING
from work.engine import TaskStateError
from work.models import Run, Task

from api.errors import conflict
from api.growth import require_owner, user_name
from api.platform import AuditedViewSet, PlatformPermission


def _days(request, default=services.WINDOW_DAYS):
    value = request.query_params.get("days", "")
    return max(1, min(365, int(value))) if value.isdigit() else default


def _agent_row(agent, days):
    next_level = agent.autonomy_level + 1
    return {
        "id": agent.pk, "name": agent.name, "department": agent.department, "runtime": agent.runtime, "capability": agent.capability,
        "autonomy_level": agent.autonomy_level, "paused": agent.paused, "model": agent.model,
        "budget_per_month_usd": str(agent.budget_per_month_usd) if agent.budget_per_month_usd is not None else None,
        "daily_run_limit": agent.daily_run_limit,
        "scorecard": services.recent(agent, days=days),
        "next_level": services.eligibility(agent, next_level) if next_level in services.RULES else None,
        "open_promotion": agent.promotions.filter(status=Promotion.Status.REQUESTED).values_list("pk", flat=True).first(),
    }


@extend_schema(tags=["autonomy"], parameters=[OpenApiParameter("days", int)], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([PlatformPermission])
def scorecards(request):
    """Every agent with its scorecard for the window (60 days by default) and its eligibility for the next level."""
    days = _days(request)
    return Response({"days": days, "rules": {str(level): rule for level, rule in services.RULES.items()}, "agents": [_agent_row(agent, days) for agent in Agent.objects.select_related("user")]})


@extend_schema(tags=["autonomy"], parameters=[OpenApiParameter("days", int)], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([PlatformPermission])
def agent_detail(request, agent_id):
    """One agent: scorecard, eligibility, monthly history and promotions."""
    agent = get_object_or_404(Agent, pk=agent_id)
    row = _agent_row(agent, _days(request))
    row["history"] = [{"period": item.period.isoformat(), **item.figures} for item in AgentEvaluation.objects.filter(agent=agent)[:12]]
    row["promotions"] = PromotionSerializer(agent.promotions.select_related("decided_by", "requested_by")[:20], many=True).data
    return Response(row)


class RunReviewSerializer(serializers.ModelSerializer):
    agent_name = serializers.CharField(source="run.agent.name", read_only=True, default=None)
    run_title = serializers.CharField(source="run.label", read_only=True)
    reviewer_name = serializers.SerializerMethodField()

    class Meta:
        model = RunReview
        fields = ["id", "run", "run_title", "agent_name", "score", "outcome", "note", "reviewer_name", "created_at"]
        read_only_fields = ["run", "created_at"]

    def get_reviewer_name(self, obj) -> str | None:
        return user_name(obj.reviewer)


class ReviewableRunSerializer(serializers.ModelSerializer):
    agent_name = serializers.CharField(source="agent.name", read_only=True, default=None)
    review = RunReviewSerializer(read_only=True)

    class Meta:
        model = Run
        fields = ["id", "agent", "agent_name", "action", "title", "status", "model", "cost_usd", "started_at", "finished_at", "error", "review"]
        read_only_fields = fields


@extend_schema(tags=["autonomy"], parameters=[OpenApiParameter("agent", int), OpenApiParameter("pending", bool)])
class ReviewableRunViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Finished agent runs to review, newest first; `pending=true` keeps the ones without a review."""

    permission_classes = [PlatformPermission]
    serializer_class = ReviewableRunSerializer
    queryset = Run.objects.none()

    def get_queryset(self):
        runs = Run.objects.exclude(agent=None).filter(status__in=Run.FINISHED).select_related("agent", "review__reviewer", "task")
        params = self.request.query_params
        if params.get("agent", "").isdigit():
            runs = runs.filter(agent_id=int(params["agent"]))
        if params.get("pending") in ("1", "true"):
            runs = runs.filter(review=None)
        return runs[:100]

    @extend_schema(request=RunReviewSerializer, responses=RunReviewSerializer)
    @action(detail=True, methods=["post"])
    def review(self, request, pk=None):
        """Record or change the owner's verdict on one run."""
        require_owner(request)
        run = get_object_or_404(Run.objects.exclude(agent=None), pk=pk)
        existing = RunReview.objects.filter(run=run).first()
        serializer = RunReviewSerializer(existing, data=request.data)
        serializer.is_valid(raise_exception=True)
        review = serializer.save(run=run, reviewer=request.user)
        record(request.user, ChangeRecord.Action.UPDATE if existing else ChangeRecord.Action.CREATE, "run_reviews", instance=review, object_label=run.label[:200], note=f"{review.outcome}, {review.score}/5")
        return Response(RunReviewSerializer(review).data, status=status.HTTP_200_OK if existing else status.HTTP_201_CREATED)


class PromotionSerializer(serializers.ModelSerializer):
    agent_name = serializers.CharField(source="agent.name", read_only=True)
    requested_by_name = serializers.SerializerMethodField()
    decided_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Promotion
        fields = [
            "id", "agent", "agent_name", "from_level", "to_level", "status", "justification", "evidence", "budget_per_run_usd", "budget_per_month_usd",
            "daily_run_limit", "expires_on", "override_reason", "decision_note", "requested_by_name", "decided_by_name", "decided_at", "reverted_at",
            "revert_reason", "created_at",
        ]
        read_only_fields = ["from_level", "status", "evidence", "override_reason", "decision_note", "decided_at", "reverted_at", "revert_reason", "created_at"]
        # One open request per agent is a domain rule answered with 409 by the service, not a 400 from the constraint.
        validators = []

    def get_requested_by_name(self, obj) -> str | None:
        return user_name(obj.requested_by)

    def get_decided_by_name(self, obj) -> str | None:
        return user_name(obj.decided_by)

    def validate_budget_per_month_usd(self, value):
        if value <= 0:
            raise serializers.ValidationError("A promoted agent needs a monthly budget above zero.")
        return value

    def validate_daily_run_limit(self, value):
        if value < 1:
            raise serializers.ValidationError("At least one run a day.")
        return value


class PromotionDecisionSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True)
    override_reason = serializers.CharField(required=False, allow_blank=True)


class LowerSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=300)
    level = serializers.IntegerField(min_value=0, max_value=2, default=2)


@extend_schema(tags=["autonomy"], parameters=[OpenApiParameter("agent", int), OpenApiParameter("status", str)])
class PromotionViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    """Promotions to autonomy levels 3 and 4: requested with limits, decided by the owner."""

    permission_classes = [PlatformPermission]
    serializer_class = PromotionSerializer
    queryset = Promotion.objects.all()

    def get_queryset(self):
        promotions = Promotion.objects.select_related("agent", "requested_by", "decided_by")
        params = self.request.query_params
        if params.get("agent", "").isdigit():
            promotions = promotions.filter(agent_id=int(params["agent"]))
        return promotions.filter(status=params["status"]) if params.get("status") in Promotion.Status.values else promotions

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            promotion = services.request_promotion(
                data["agent"], request.user, to_level=data["to_level"], justification=data["justification"], budget_per_month_usd=data["budget_per_month_usd"],
                daily_run_limit=data["daily_run_limit"], budget_per_run_usd=data.get("budget_per_run_usd"), expires_on=data.get("expires_on"),
            )
        except TaskStateError as exc:
            return conflict(exc, "promotion_state")
        record(request.user, ChangeRecord.Action.CREATE, "promotions", instance=promotion)
        return Response(self.get_serializer(promotion).data, status=status.HTTP_201_CREATED)

    def _decide(self, request, change):
        promotion = self.get_object()
        serializer = PromotionDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            change(promotion, serializer.validated_data)
        except TaskStateError as exc:
            return conflict(exc, "promotion_state")
        promotion.refresh_from_db()
        record(request.user, ChangeRecord.Action.UPDATE, "promotions", instance=promotion, note=promotion.get_status_display())
        return Response(self.get_serializer(promotion).data)

    @extend_schema(request=PromotionDecisionSerializer, responses=PromotionSerializer)
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        return self._decide(request, lambda promotion, data: services.approve(promotion, request.user, override_reason=data.get("override_reason", ""), note=data.get("note", "")))

    @extend_schema(request=PromotionDecisionSerializer, responses=PromotionSerializer)
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        return self._decide(request, lambda promotion, data: services.reject(promotion, request.user, data.get("note", "")))


@extend_schema(tags=["autonomy"], request=LowerSerializer, responses=OpenApiTypes.OBJECT)
@api_view(["POST"])
@permission_classes([PlatformPermission])
def lower_agent(request, agent_id):
    """The owner takes an agent back to controlled execution or lower at once."""
    agent = get_object_or_404(Agent, pk=agent_id)
    serializer = LowerSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    lowered = services.lower(agent, serializer.validated_data["reason"], request.user, serializer.validated_data["level"])
    agent.refresh_from_db()
    return Response({"agent": agent.pk, "autonomy_level": agent.autonomy_level, "lowered": lowered})


class ModelRouteSerializer(serializers.ModelSerializer):
    updated_by_name = serializers.SerializerMethodField()

    class Meta:
        model = ModelRoute
        fields = ["id", "action", "model", "enabled", "note", "updated_by_name", "updated_at"]
        read_only_fields = ["updated_at"]

    def get_updated_by_name(self, obj) -> str | None:
        return user_name(obj.updated_by)

    def validate_model(self, value):
        if value not in PRICING:
            raise serializers.ValidationError("One of the priced Claude models.")
        return value

    def validate_action(self, value):
        from work.actions import REGISTRY

        if value not in REGISTRY:
            raise serializers.ValidationError("A registered action.")
        return value


@extend_schema(tags=["autonomy"])
class ModelRouteViewSet(AuditedViewSet):
    serializer_class = ModelRouteSerializer
    resource = "model_routes"
    label_field = "action"
    queryset = ModelRoute.objects.all()

    def get_queryset(self):
        return ModelRoute.objects.select_related("updated_by")

    def perform_create(self, serializer):
        serializer.save(updated_by=self.request.user)
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=serializer.instance, after=serializer.data)

    def perform_update(self, serializer):
        before = self.get_serializer(serializer.instance).data
        serializer.save(updated_by=self.request.user)
        record(self.request.user, ChangeRecord.Action.UPDATE, self.resource, instance=serializer.instance, before=before, after=serializer.data)


@extend_schema(tags=["autonomy"], parameters=[OpenApiParameter("month", str, description="YYYY-MM")], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([PlatformPermission])
def ai_costs(request):
    """The month's AI spend by agent, action and model, cache savings, budgets and cheaper-model suggestions."""
    value = request.query_params.get("month", "")
    try:
        month = date.fromisoformat(f"{value}-01") if value else timezone.localdate()
    except ValueError:
        raise serializers.ValidationError({"month": "A month as YYYY-MM."}) from None
    data = costs.report(month)
    data["models"] = sorted(PRICING)
    return Response(data)


class StartWorkflowSerializer(serializers.Serializer):
    template = serializers.ChoiceField(choices=sorted(workflows.REGISTRY))
    inputs = serializers.DictField(required=False, help_text="The workflow's inputs; flat `inputs.<name>` keys are accepted too.")


def _workflow_row(run):
    tasks = run.objective.tasks.all()
    return {
        "id": run.pk, "template": run.template, "label": workflows.REGISTRY[run.template].label if run.template in workflows.REGISTRY else run.template,
        "objective": run.objective_id, "title": run.objective.title, "status": run.objective.status, "product": run.objective.product.name if run.objective.product_id else None,
        "started_by": user_name(run.started_by), "created_at": run.created_at,
        "steps": [
            {"task": task.pk, "title": task.title, "department": task.department, "status": task.status, "assignee": user_name(task.assignee), "automated": bool(task.action)}
            for task in tasks.order_by("created_at", "pk")
        ],
        "done": tasks.filter(status=Task.Status.DONE).count(),
        "total": tasks.count(),
    }


@extend_schema(tags=["autonomy"], methods=["GET"], responses=OpenApiTypes.OBJECT)
@extend_schema(tags=["autonomy"], methods=["POST"], request=StartWorkflowSerializer, responses=OpenApiTypes.OBJECT)
@api_view(["GET", "POST"])
@permission_classes([PlatformPermission])
def workflow_runs(request):
    """GET: the workflow catalog and the latest runs with each step. POST: the owner starts a workflow."""
    if request.method == "GET":
        catalog = [{"key": item.key, "label": item.label, "description": item.description, "inputs": item.inputs} for item in workflows.REGISTRY.values()]
        runs = WorkflowRun.objects.select_related("objective__product", "started_by")[:50]
        return Response({"catalog": catalog, "runs": [_workflow_row(run) for run in runs]})
    serializer = StartWorkflowSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    try:
        inputs = serializer.validated_data.get("inputs") or {key.removeprefix("inputs."): value for key, value in request.data.items() if key.startswith("inputs.")}
        run = workflows.start(serializer.validated_data["template"], inputs, request.user)
    except workflows.WorkflowInputError as exc:
        return conflict(exc, "workflow_input")
    record(request.user, ChangeRecord.Action.CREATE, "workflows", instance=run.objective, object_label=run.objective.title)
    return Response(_workflow_row(run), status=status.HTTP_201_CREATED)

