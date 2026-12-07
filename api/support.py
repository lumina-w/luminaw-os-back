"""Support and customer success (stage 5.2): tickets with service levels, onboarding, satisfaction, churn risk,
the customer help center and the cancellation process. Salespeople and the owner work tickets and customers;
the owner sets the policy and closes cancellations."""

from datetime import date, timedelta

from django.db import transaction
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from governance.access import access_for
from governance.audit import record
from governance.clock import action_time
from governance.models import ChangeRecord
from os_ui.models import ProcessGuide
from support import services
from support.models import Cancellation, ChurnRisk, HelpArticle, Onboarding, OnboardingStep, SatisfactionResponse, SupportPolicy, Ticket, TicketMessage
from work.engine import TaskStateError, spawn
from work.models import Department

from api.agent_tasks import run_or_queue
from api.errors import conflict
from api.growth import CommercialPermission, GrowthViewSet, require_owner, scoped, user_name
from api.offline import StaleVersionMixin


def _ask_agent(request, *, title, product, action_name, params):
    with transaction.atomic():
        task = spawn(title=title[:200], department=Department.CUSTOMER_SUCCESS, product=product, action=action_name, params=params, created_by=request.user, max_attempts=1)
    record(request.user, ChangeRecord.Action.CREATE, "tasks", instance=task, object_label=task.title, product_id=task.product_id, note="Asked the customer success agent")
    return task


class TicketMessageSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()

    class Meta:
        model = TicketMessage
        fields = ["id", "author_name", "from_customer", "internal", "body", "created_at"]
        read_only_fields = ["author_name", "created_at"]

    def get_author_name(self, obj) -> str | None:
        return user_name(obj.author)


class TicketSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    client_name = serializers.CharField(source="client.name", read_only=True, default=None)
    assignee_name = serializers.SerializerMethodField()
    engineering_task_status = serializers.CharField(source="engineering_task.status", read_only=True, default=None)
    incident_title = serializers.CharField(source="incident.title", read_only=True, default=None)
    overdue = serializers.SerializerMethodField()

    class Meta:
        model = Ticket
        fields = [
            "id", "product", "product_name", "client", "client_name", "account", "requester_name", "requester_email", "subject", "body", "channel", "category",
            "priority", "status", "assignee", "assignee_name", "first_response_due", "resolution_due", "first_responded_at", "resolved_at", "breached", "overdue",
            "engineering_task", "engineering_task_status", "incident", "incident_title", "triage_summary", "suggested_reply", "triaged_by_agent", "created_at", "updated_at",
        ]
        read_only_fields = [
            "status", "first_response_due", "resolution_due", "first_responded_at", "resolved_at", "breached", "engineering_task", "triage_summary",
            "suggested_reply", "triaged_by_agent", "created_at", "updated_at",
        ]

    def get_assignee_name(self, obj) -> str | None:
        return user_name(obj.assignee)

    def get_overdue(self, obj) -> bool:
        if obj.status not in Ticket.OPEN_STATUSES:
            return False
        now = timezone.now()
        return bool((obj.first_responded_at is None and obj.first_response_due and obj.first_response_due < now) or (obj.resolution_due and obj.resolution_due < now))

    def validate(self, attrs):
        if self.instance is not None and "body" in attrs and attrs["body"] != self.instance.body:
            raise serializers.ValidationError({"body": "The customer's words do not change; add a message instead."})
        return attrs


class MessageInput(serializers.Serializer):
    body = serializers.CharField()
    internal = serializers.BooleanField(default=False)
    from_customer = serializers.BooleanField(default=False, help_text="The customer's answer, recorded by the team.")


class LinkIncidentSerializer(serializers.Serializer):
    incident = serializers.IntegerField(allow_null=True)


@extend_schema(tags=["support"], parameters=[OpenApiParameter(name, type_) for name, type_ in (("product", int), ("status", str), ("open", bool), ("priority", str), ("assignee", int), ("client", int))])
class TicketViewSet(StaleVersionMixin, GrowthViewSet):
    serializer_class = TicketSerializer
    resource = "tickets"
    label_field = "subject"
    queryset = Ticket.objects.all()
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        tickets = self.scope(Ticket.objects.select_related("product", "client", "assignee", "engineering_task", "incident"))
        params = self.request.query_params
        if params.get("open") in ("1", "true"):
            tickets = tickets.filter(status__in=Ticket.OPEN_STATUSES)
        if params.get("status") in Ticket.Status.values:
            tickets = tickets.filter(status=params["status"])
        if params.get("priority") in Ticket.Priority.values:
            tickets = tickets.filter(priority=params["priority"])
        for name in ("assignee", "client"):
            if params.get(name, "").isdigit():
                tickets = tickets.filter(**{f"{name}_id": int(params[name])})
        return tickets

    def perform_create(self, serializer):
        self._check_product(serializer)
        ticket = services.open_ticket(user=self.request.user, **serializer.validated_data)
        serializer.instance = ticket
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=ticket, after=serializer.data, product_id=ticket.product_id)

    def perform_update(self, serializer):
        priority = serializer.validated_data.pop("priority", None)
        super().perform_update(serializer)
        if priority and priority != serializer.instance.priority:
            services.reprioritize(serializer.instance, priority)

    def _move(self, ticket, change, note):
        before = self.get_serializer(ticket).data
        try:
            change()
        except TaskStateError as exc:
            return conflict(exc, "ticket_state")
        ticket.refresh_from_db()
        self.audit(ticket, note, before)
        return Response(self.get_serializer(ticket).data)

    @extend_schema(methods=["GET"], request=None, responses=TicketMessageSerializer(many=True))
    @extend_schema(methods=["POST"], request=MessageInput, responses=TicketMessageSerializer)
    @action(detail=True, methods=["get", "post"])
    def messages(self, request, pk=None):
        """The conversation. Posting an answer (not internal) records the first response and waits for the customer."""
        ticket = self.get_object()
        if request.method == "GET":
            return Response(TicketMessageSerializer(ticket.messages.select_related("author"), many=True).data)
        serializer = MessageInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            message = services.add_message(ticket, request.user, **serializer.validated_data)
        except TaskStateError as exc:
            return conflict(exc, "ticket_state")
        self.audit(ticket, "Internal note" if message.internal else "Customer message" if message.from_customer else "Answered")
        return Response(TicketMessageSerializer(message).data, status=status.HTTP_201_CREATED)

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["post"])
    def triage(self, request, pk=None):
        """The customer success agent classifies the ticket and suggests an answer. Queued on PostgreSQL; inline locally."""
        ticket = self.get_object()
        task = _ask_agent(request, title=f"Triage: {ticket.subject}", product=ticket.product, action_name="agents.triage_ticket", params={"ticket": ticket.pk})
        return run_or_queue(task, ticket=ticket.pk)

    @extend_schema(request=None, responses=TicketSerializer)
    @action(detail=True, methods=["post"])
    def resolve(self, request, pk=None):
        ticket = self.get_object()
        return self._move(ticket, lambda: services.resolve(ticket, request.user), "Resolved")

    @extend_schema(request=None, responses=TicketSerializer)
    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        ticket = self.get_object()
        return self._move(ticket, lambda: services.close(ticket), "Closed")

    @extend_schema(request=None, responses=TicketSerializer)
    @action(detail=True, methods=["post"])
    def reopen(self, request, pk=None):
        ticket = self.get_object()
        return self._move(ticket, lambda: services.reopen(ticket), "Reopened")

    @extend_schema(request=None, responses=TicketSerializer)
    @action(detail=True, methods=["post"])
    def escalate(self, request, pk=None):
        """A bug or incident becomes an engineering task linked to the ticket."""
        ticket = self.get_object()
        return self._move(ticket, lambda: services.escalate(ticket, request.user), "Sent to engineering")

    @extend_schema(request=LinkIncidentSerializer, responses=TicketSerializer)
    @action(detail=True, methods=["post"], url_path="link-incident")
    def link_incident(self, request, pk=None):
        from infra.models import Incident

        ticket = self.get_object()
        serializer = LinkIncidentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        incident_id = serializer.validated_data["incident"]
        if incident_id is not None and not Incident.objects.filter(pk=incident_id).exists():
            raise serializers.ValidationError({"incident": "That incident does not exist."})

        def change():
            ticket.incident_id = incident_id
            if incident_id is not None:
                ticket.category = Ticket.Category.INCIDENT
            ticket.save(update_fields=["incident", "category", "updated_at"])

        return self._move(ticket, change, "Linked to an incident" if incident_id else "Unlinked from the incident")


class SupportPolicySerializer(serializers.ModelSerializer):
    class Meta:
        model = SupportPolicy
        fields = ["targets", "survey_after_resolution", "updated_at"]
        read_only_fields = ["updated_at"]

    def validate_targets(self, value):
        if not isinstance(value, dict) or set(value) != set(Ticket.Priority.values):
            raise serializers.ValidationError("Hours for every priority: low, medium, high and critical.")
        for pair in value.values():
            if not (isinstance(pair, list) and len(pair) == 2 and all(isinstance(hours, int) and 0 < hours <= 2000 for hours in pair) and pair[0] <= pair[1]):
                raise serializers.ValidationError("Each priority takes [first answer hours, resolution hours], the first not above the second.")
        return value


@extend_schema(tags=["support"], methods=["GET"], responses=SupportPolicySerializer)
@extend_schema(tags=["support"], methods=["PATCH"], request=SupportPolicySerializer, responses=SupportPolicySerializer)
@api_view(["GET", "PATCH"])
@permission_classes([CommercialPermission])
def support_policy(request):
    """Service levels: hours to the first answer and to the resolution per priority. The owner changes them."""
    policy = SupportPolicy.current()
    if request.method == "GET":
        return Response(SupportPolicySerializer(policy).data)
    require_owner(request)
    before = SupportPolicySerializer(policy).data
    serializer = SupportPolicySerializer(policy, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    record(request.user, ChangeRecord.Action.UPDATE, "support_policy", instance=policy, object_label="Support policy", before=before, after=serializer.data)
    return Response(serializer.data)


class StepSerializer(serializers.ModelSerializer):
    class Meta:
        model = OnboardingStep
        fields = ["id", "position", "title", "due_on", "done_at"]
        read_only_fields = ["id", "position", "done_at"]


class OnboardingSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    client_name = serializers.CharField(source="client.name", read_only=True, default=None)
    owner_name = serializers.SerializerMethodField()
    steps = StepSerializer(many=True, read_only=True)
    progress = serializers.SerializerMethodField()
    step_titles = serializers.ListField(child=serializers.CharField(max_length=300), write_only=True, required=False, help_text="The steps, in order.")
    steps_text = serializers.CharField(write_only=True, required=False, allow_blank=True, help_text="The steps, one per line.")
    guide = serializers.PrimaryKeyRelatedField(queryset=ProcessGuide.objects.all(), write_only=True, required=False, allow_null=True, help_text="Copy the steps of a process guide.")

    class Meta:
        model = Onboarding
        fields = [
            "id", "product", "product_name", "client", "client_name", "account", "customer", "owner", "owner_name", "status", "started_on", "target_on",
            "completed_on", "notes", "steps", "progress", "step_titles", "steps_text", "guide", "created_at", "updated_at",
        ]
        read_only_fields = ["completed_on", "created_at"]

    def get_owner_name(self, obj) -> str | None:
        return user_name(obj.owner)

    def get_progress(self, obj) -> dict:
        steps = list(obj.steps.all())
        return {"done": sum(1 for step in steps if step.done_at), "total": len(steps)}

    def create(self, validated):
        titles = validated.pop("step_titles", None) or [line.strip()[:300] for line in validated.pop("steps_text", "").splitlines() if line.strip()]
        validated.pop("steps_text", None)
        guide = validated.pop("guide", None)
        if guide is not None and not titles:
            titles = [step.content[:300] for step in guide.steps.order_by("position")]
        onboarding = Onboarding.objects.create(**validated)
        OnboardingStep.objects.bulk_create(OnboardingStep(onboarding=onboarding, position=index, title=title) for index, title in enumerate(titles, start=1))
        return onboarding

    def update(self, instance, validated):
        for name in ("step_titles", "steps_text", "guide"):
            validated.pop(name, None)
        if validated.get("status") == Onboarding.Status.DONE and instance.status != Onboarding.Status.DONE:
            validated["completed_on"] = timezone.localdate()
        return super().update(instance, validated)


class StepInput(serializers.Serializer):
    step = serializers.IntegerField()
    done = serializers.BooleanField()


@extend_schema(tags=["support"], parameters=[OpenApiParameter("product", int), OpenApiParameter("status", str)])
class OnboardingViewSet(StaleVersionMixin, GrowthViewSet):
    serializer_class = OnboardingSerializer
    resource = "onboardings"
    label_field = "customer"
    queryset = Onboarding.objects.all()

    def get_queryset(self):
        onboardings = self.scope(Onboarding.objects.select_related("product", "client", "owner").prefetch_related("steps"))
        status_ = self.request.query_params.get("status", "")
        return onboardings.filter(status=status_) if status_ in Onboarding.Status.values else onboardings

    @extend_schema(request=StepInput, responses=OnboardingSerializer)
    @action(detail=True, methods=["post"])
    def step(self, request, pk=None):
        """Mark one step done or not; the onboarding is done when every step is."""
        onboarding = self.get_object()
        serializer = StepInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        step = onboarding.steps.filter(pk=serializer.validated_data["step"]).first()
        if step is None:
            raise serializers.ValidationError({"step": "A step of this onboarding."})
        before = self.get_serializer(onboarding).data
        step.done_at = action_time() if serializer.validated_data["done"] else None
        step.save(update_fields=["done_at"])
        if not onboarding.steps.filter(done_at=None).exists():
            onboarding.status, onboarding.completed_on = Onboarding.Status.DONE, timezone.localdate(action_time())
        elif onboarding.status == Onboarding.Status.DONE:
            onboarding.status, onboarding.completed_on = Onboarding.Status.ACTIVE, None
        onboarding.save(update_fields=["status", "completed_on", "updated_at"])
        onboarding = self.get_queryset().get(pk=onboarding.pk)
        self.audit(onboarding, f"Step {step.position} {'done' if step.done_at else 'reopened'}", before)
        return Response(self.get_serializer(onboarding).data)


class SatisfactionSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    client_name = serializers.CharField(source="client.name", read_only=True, default=None)

    class Meta:
        model = SatisfactionResponse
        fields = ["id", "kind", "score", "comment", "product", "product_name", "client", "client_name", "account", "ticket", "responded_at", "created_at"]
        read_only_fields = ["created_at"]

    def validate(self, attrs):
        kind, score = attrs.get("kind", getattr(self.instance, "kind", None)), attrs.get("score", getattr(self.instance, "score", None))
        if kind == SatisfactionResponse.Kind.CSAT and not 1 <= score <= 5:
            raise serializers.ValidationError({"score": "CSAT goes from 1 to 5."})
        ticket = attrs.get("ticket")
        if ticket is not None:
            attrs.setdefault("product", ticket.product)
            attrs.setdefault("client", ticket.client)
            attrs.setdefault("account", ticket.account)
        return attrs


def _period(request, days=89):
    today = timezone.localdate()
    try:
        end = date.fromisoformat(request.query_params["end"]) if request.query_params.get("end") else today
        start = date.fromisoformat(request.query_params["start"]) if request.query_params.get("start") else end - timedelta(days=days)
    except ValueError:
        raise serializers.ValidationError("Dates as YYYY-MM-DD.") from None
    return start, end


@extend_schema(tags=["support"], parameters=[OpenApiParameter("product", int), OpenApiParameter("kind", str)])
class SatisfactionViewSet(GrowthViewSet):
    serializer_class = SatisfactionSerializer
    resource = "satisfaction"
    label_field = "kind"
    queryset = SatisfactionResponse.objects.all()
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        rows = self.scope(SatisfactionResponse.objects.select_related("product", "client"))
        kind = self.request.query_params.get("kind", "")
        return rows.filter(kind=kind) if kind in SatisfactionResponse.Kind.values else rows

    @extend_schema(parameters=[OpenApiParameter("start", OpenApiTypes.DATE), OpenApiParameter("end", OpenApiTypes.DATE), OpenApiParameter("product", int)], responses=OpenApiTypes.OBJECT)
    @action(detail=False, methods=["get"])
    def summary(self, request):
        """CSAT and NPS of the period (90 days by default), overall or for one product."""
        start, end = _period(request)
        product = request.query_params.get("product", "")
        from os_ui.models import Product

        chosen = Product.objects.filter(pk=int(product)).first() if product.isdigit() else None
        if chosen is not None and not access_for(request.user).allows_product(chosen.pk):
            chosen = None
        return Response({"start": start.isoformat(), "end": end.isoformat(), **services.satisfaction(start, end, chosen)})


class ChurnRiskSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    client_name = serializers.CharField(source="client.name", read_only=True, default=None)

    class Meta:
        model = ChurnRisk
        fields = ["id", "customer", "product", "product_name", "client", "client_name", "account", "score", "level", "signals", "analysis", "actions", "analyzed_at", "computed_at"]
        read_only_fields = fields


@extend_schema(tags=["support"], parameters=[OpenApiParameter("product", int), OpenApiParameter("level", str)])
class ChurnRiskViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [CommercialPermission]
    serializer_class = ChurnRiskSerializer
    queryset = ChurnRisk.objects.all()

    def get_queryset(self):
        risks = scoped(self.request, ChurnRisk.objects.select_related("product", "client"))
        params = self.request.query_params
        if params.get("product", "").isdigit():
            risks = risks.filter(product_id=int(params["product"]))
        return risks.filter(level=params["level"]) if params.get("level") in ChurnRisk.Level.values else risks

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["post"])
    def analyze(self, request, pk=None):
        """The customer success agent explains the risk and recommends actions. Queued on PostgreSQL; inline locally."""
        risk = self.get_object()
        task = _ask_agent(request, title=f"Churn risk: {risk.customer}", product=risk.product, action_name="agents.churn_analysis", params={"risk": risk.pk})
        return run_or_queue(task, risk=risk.pk)

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=False, methods=["post"])
    def recompute(self, request):
        """Score every customer now instead of at the daily run."""
        require_owner(request)
        return Response({"at_risk": services.compute_churn_risk()})


class HelpArticleSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)

    class Meta:
        model = HelpArticle
        fields = ["id", "product", "product_name", "slug", "language", "title", "summary", "body", "published", "position", "updated_at"]
        read_only_fields = ["updated_at"]


@extend_schema(tags=["support"], parameters=[OpenApiParameter("product", int), OpenApiParameter("language", str)])
class HelpArticleViewSet(GrowthViewSet):
    serializer_class = HelpArticleSerializer
    resource = "help_articles"
    label_field = "title"
    queryset = HelpArticle.objects.all()

    def get_queryset(self):
        articles = self.scope(HelpArticle.objects.select_related("product"))
        language = self.request.query_params.get("language", "")
        return articles.filter(language=language) if language in ("es", "en") else articles


class CancellationSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    client_name = serializers.CharField(source="client.name", read_only=True, default=None)
    proposal = serializers.SerializerMethodField()
    proposal_status = serializers.SerializerMethodField()
    proposal_title = serializers.SerializerMethodField()

    class Meta:
        model = Cancellation
        fields = [
            "id", "customer", "product", "product_name", "client", "client_name", "account", "scheduled", "reported_at", "status", "crm_updated_at", "reason",
            "analysis", "recoverable", "recovery_offer", "opportunity", "proposal", "proposal_status", "proposal_title", "result_note", "closed_at", "created_at",
        ]
        read_only_fields = [field for field in fields if field != "reason"]

    def get_proposal(self, obj) -> int | None:
        proposal = obj.current_proposal
        return proposal.pk if proposal else None

    def get_proposal_status(self, obj) -> str | None:
        proposal = obj.current_proposal
        return proposal.status if proposal else None

    def get_proposal_title(self, obj) -> str | None:
        proposal = obj.current_proposal
        return proposal.title if proposal else None


class CloseCancellationSerializer(serializers.Serializer):
    outcome = serializers.ChoiceField(choices=[Cancellation.Status.RECOVERED, Cancellation.Status.LOST])
    note = serializers.CharField(required=False, allow_blank=True)


@extend_schema(tags=["support"], parameters=[OpenApiParameter("product", int), OpenApiParameter("open", bool)])
class CancellationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    permission_classes = [CommercialPermission]
    serializer_class = CancellationSerializer
    queryset = Cancellation.objects.all()
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        rows = scoped(self.request, Cancellation.objects.select_related("product", "client", "proposal"))
        params = self.request.query_params
        if params.get("product", "").isdigit():
            rows = rows.filter(product_id=int(params["product"]))
        return rows.exclude(status__in=Cancellation.CLOSED) if params.get("open") in ("1", "true") else rows

    def perform_update(self, serializer):
        before = self.get_serializer(serializer.instance).data
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, "cancellations", instance=instance, before=before, after=self.get_serializer(instance).data, product_id=instance.product_id)

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["post"])
    def analyze(self, request, pk=None):
        """Run the analysis again (for example after recording the customer's reason). Queued on PostgreSQL; inline locally."""
        cancellation = self.get_object()
        if cancellation.status in Cancellation.CLOSED:
            return conflict(TaskStateError("This cancellation is already closed."), "cancellation_state")
        task = _ask_agent(request, title=f"Cancellation analysis: {cancellation.customer}", product=cancellation.product, action_name="agents.cancellation_analysis", params={"cancellation": cancellation.pk})
        return run_or_queue(task, cancellation=cancellation.pk)

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["post"])
    def recover(self, request, pk=None):
        """Open the recovery opportunity and ask the commercial agent for its proposal, which the owner approves before it is sent."""
        cancellation = self.get_object()
        try:
            opportunity = services.start_recovery(cancellation, request.user)
        except TaskStateError as exc:
            return conflict(exc, "cancellation_state")
        with transaction.atomic():
            task = spawn(
                title=f"Recovery proposal: {cancellation.customer}"[:200], department=Department.COMMERCIAL, product=cancellation.product,
                action="agents.draft_proposal", params={"opportunity": opportunity.pk}, created_by=request.user, max_attempts=1,
            )
        record(request.user, ChangeRecord.Action.UPDATE, "cancellations", instance=cancellation, product_id=cancellation.product_id, note="Recovery started")
        return run_or_queue(task, cancellation=cancellation.pk, opportunity=opportunity.pk)

    @extend_schema(request=CloseCancellationSerializer, responses=CancellationSerializer)
    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        """Record the result: recovered or lost."""
        cancellation = self.get_object()
        serializer = CloseCancellationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        before = self.get_serializer(cancellation).data
        try:
            services.close_cancellation(cancellation, serializer.validated_data["outcome"], serializer.validated_data.get("note", ""))
        except TaskStateError as exc:
            return conflict(exc, "cancellation_state")
        record(request.user, ChangeRecord.Action.UPDATE, "cancellations", instance=cancellation, before=before, after=self.get_serializer(cancellation).data, product_id=cancellation.product_id, note="Closed")
        return Response(self.get_serializer(cancellation).data)


@extend_schema(tags=["support"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([CommercialPermission])
def support_overview(request):
    """Open tickets by priority, missed deadlines, response time, satisfaction, onboardings, churn risk and open cancellations."""
    return Response(services.overview(scope=lambda queryset: scoped(request, queryset)))
