"""Agent principals: the owner registers them with a role and scope and issues their API tokens."""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.db import transaction
from django.utils import timezone
from django.db.models import Count, Q, Sum
from django.utils.text import slugify
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from governance.access import account_status
from governance.audit import record
from governance.models import Agent, AgentControl, AgentToken, ChangeRecord, Invitation, Membership
from governance.roles import GROUP_OF_ROLE, OSRole
from os_ui.models import Product
from work.actions import REGISTRY
from work.models import Department, Run

from api.people import _validate_grants
from api.permissions import IsOwner

User = get_user_model()


SPEC_FIELDS = [
    "job_title",
    "avatar",
    "hands_off_to",
    "reports_to",
    "department",
    "runtime",
    "capability",
    "autonomy_level",
    "objectives",
    "instructions",
    "knowledge_sources",
    "tools",
    "approval_rules",
    "model",
    "budget_per_run_usd",
    "budget_per_month_usd",
    "daily_run_limit",
    "github_repository",
    "github_workflow",
    "github_label",
]


def _known_actions(value):
    if not isinstance(value, list) or any(name not in REGISTRY for name in value):
        raise serializers.ValidationError(f"Use action names from: {', '.join(sorted(REGISTRY))}.")
    return value


def money(value):
    return str(Decimal(value or 0).quantize(Decimal("0.0001")))


def month_start():
    return timezone.localtime().replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def indicators(agent):
    runs = Run.objects.filter(agent=agent)
    totals = runs.aggregate(
        total=Count("id"),
        succeeded=Count("id", filter=Q(status=Run.Status.SUCCEEDED)),
        failed=Count("id", filter=Q(status=Run.Status.FAILED)),
        cost=Sum("cost_usd"),
    )
    month = runs.filter(started_at__gte=month_start()).aggregate(cost=Sum("cost_usd"), count=Count("id"))
    finished = [run.duration_ms for run in runs.exclude(finished_at=None).only("started_at", "finished_at")[:200]]
    decided = totals["succeeded"] + totals["failed"]
    return {
        "runs": totals["total"],
        "succeeded": totals["succeeded"],
        "failed": totals["failed"],
        "success_rate": round(totals["succeeded"] / decided, 3) if decided else None,
        "month_runs": month["count"],
        "month_cost_usd": money(month["cost"]),
        "total_cost_usd": money(totals["cost"]),
        "avg_duration_ms": int(sum(finished) / len(finished)) if finished else None,
        "open_tasks": agent.user.assigned_tasks.exclude(status__in=["done", "failed", "cancelled"]).count(),
    }


class AgentTokenSerializer(serializers.ModelSerializer):
    class Meta:
        model = AgentToken
        fields = ["id", "label", "prefix", "created_at", "last_used_at", "revoked_at"]
        read_only_fields = fields


class AgentSerializer(serializers.ModelSerializer):
    role = serializers.ChoiceField(choices=Invitation._meta.get_field("role").choices, write_only=True)
    products = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all(), many=True, required=False, write_only=True)
    sections = serializers.ListField(child=serializers.CharField(), write_only=True)
    can_request_changes = serializers.BooleanField(default=False, write_only=True)
    user = serializers.IntegerField(source="user_id", read_only=True)
    status = serializers.SerializerMethodField()
    tokens = AgentTokenSerializer(many=True, read_only=True)

    indicators = serializers.SerializerMethodField()
    department = serializers.ChoiceField(choices=Department.choices, required=False)

    class Meta:
        model = Agent
        fields = [
            "id",
            "user",
            "name",
            "description",
            "role",
            "products",
            "sections",
            "can_request_changes",
            "status",
            "tokens",
            "created_at",
            *SPEC_FIELDS,
            "paused",
            "paused_at",
            "indicators",
        ]
        read_only_fields = ["created_at", "paused", "paused_at"]

    def get_status(self, obj) -> str | None:
        return account_status(obj.user)

    def get_indicators(self, obj) -> dict:
        return indicators(obj)

    def validate_tools(self, value):
        return _known_actions(value)

    def validate_approval_rules(self, value):
        return _known_actions(value)

    def validate_knowledge_sources(self, value):
        if not isinstance(value, list) or not all(isinstance(item, str) and item.strip() for item in value):
            raise serializers.ValidationError("A list of repositories or paths.")
        return [item.strip() for item in value]

    def validate(self, attrs):
        if self.instance is None:
            _validate_grants(attrs["role"], attrs["sections"], attrs.get("can_request_changes", False))
        successor = attrs.get("hands_off_to")
        if successor is not None and self.instance is not None and successor.pk == self.instance.pk:
            raise serializers.ValidationError({"hands_off_to": "An agent cannot hand off to itself."})
        manager = attrs.get("reports_to")
        while manager is not None and self.instance is not None:
            if manager.pk == self.instance.pk:
                raise serializers.ValidationError({"reports_to": "An agent cannot report to itself or to an agent that reports to it."})
            manager = manager.reports_to
        level, current = attrs.get("autonomy_level"), getattr(self.instance, "autonomy_level", Agent.Autonomy.OBSERVATION)
        if level is not None and level >= Agent.Autonomy.LIMITED and level > current:
            raise serializers.ValidationError({"autonomy_level": "Levels 3 and 4 are granted through a promotion in Autonomy, with its limits."})
        runtime = attrs.get("runtime", getattr(self.instance, "runtime", Agent.Runtime.EXTERNAL))
        if runtime == Agent.Runtime.GITHUB and not attrs.get("github_workflow", getattr(self.instance, "github_workflow", "")):
            raise serializers.ValidationError({"github_workflow": "A GitHub agent needs the workflow file whose runs are its own."})
        return attrs

    def create(self, validated_data):
        role = OSRole(validated_data.pop("role"))
        products = validated_data.pop("products", [])
        sections = validated_data.pop("sections")
        can_request = validated_data.pop("can_request_changes", False)
        if "reports_to" not in validated_data and validated_data.get("capability") != Agent.Capability.ORCHESTRATOR:
            validated_data["reports_to"] = Agent.objects.filter(capability=Agent.Capability.ORCHESTRATOR).first()
        base = f"agent-{slugify(validated_data['name'])[:100] or 'unnamed'}"
        username, suffix = base, 2
        while User.objects.filter(username=username).exists():
            username, suffix = f"{base}-{suffix}", suffix + 1
        with transaction.atomic():
            user = User(username=username, first_name=validated_data["name"][:150])
            user.set_unusable_password()
            user.save()
            user.groups.add(Group.objects.get_or_create(name=GROUP_OF_ROLE[role])[0])
            membership = Membership.objects.create(user=user, sections=sections, can_request_changes=can_request)
            membership.products.set(products)
            return Agent.objects.create(user=user, **validated_data)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        membership = Membership.objects.filter(user=instance.user).first()
        role = instance.user.groups.filter(name__in=GROUP_OF_ROLE.values()).values_list("name", flat=True).first()
        data.update(
            {
                "role": next((r.value for r, g in GROUP_OF_ROLE.items() if g == role), None),
                "products": list(membership.products.values_list("pk", flat=True)) if membership else [],
                "sections": membership.sections if membership else [],
                "can_request_changes": membership.can_request_changes if membership else False,
            }
        )
        return data


class PauseSerializer(serializers.Serializer):
    paused = serializers.BooleanField()
    changed_at = serializers.DateTimeField(read_only=True)


class IssueTokenSerializer(serializers.Serializer):
    label = serializers.CharField(max_length=120)


@extend_schema(tags=["people"])
class AgentViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    """Grants, suspension and reactivation of an agent go through /api/v1/people/ like any collaborator."""

    serializer_class = AgentSerializer
    permission_classes = [IsOwner]

    def get_queryset(self):
        return Agent.objects.select_related("user").prefetch_related("tokens")

    def perform_create(self, serializer):
        agent = serializer.save(created_by=self.request.user)
        record(self.request.user, ChangeRecord.Action.CREATE, "agents", instance=agent, after=serializer.data)

    def update(self, request, *args, **kwargs):
        """The specification only; grants and suspension go through /api/v1/people/."""
        agent = self.get_object()
        allowed = {key: value for key, value in request.data.items() if key in SPEC_FIELDS or key in ("name", "description")}
        serializer = self.get_serializer(agent, data=allowed, partial=True)
        serializer.is_valid(raise_exception=True)
        before = {field: serializer.to_representation(agent).get(field) for field in allowed}
        agent = serializer.save()
        after = {field: serializer.to_representation(agent).get(field) for field in allowed}
        record(request.user, ChangeRecord.Action.UPDATE, "agents", instance=agent, before=before, after=after)
        return Response(self.get_serializer(agent).data)

    def _set_paused(self, request, paused):
        agent = self.get_object()
        agent.paused, agent.paused_at = paused, timezone.now() if paused else None
        agent.save(update_fields=["paused", "paused_at"])
        record(request.user, ChangeRecord.Action.SUSPEND if paused else ChangeRecord.Action.REACTIVATE, "agents", instance=agent, note="Paused" if paused else "Resumed")
        return Response(self.get_serializer(agent).data)

    @extend_schema(request=None, responses=AgentSerializer)
    @action(detail=True, methods=["post"])
    def pause(self, request, pk=None):
        return self._set_paused(request, True)

    @extend_schema(request=None, responses=AgentSerializer)
    @action(detail=True, methods=["post"])
    def resume(self, request, pk=None):
        return self._set_paused(request, False)

    @extend_schema(request=PauseSerializer, responses=PauseSerializer)
    @action(detail=False, methods=["get", "post"])
    def control(self, request):
        """The global pause: while on, no task is dispatched to any agent."""
        control = AgentControl.current()
        if request.method == "POST":
            body = PauseSerializer(data=request.data)
            body.is_valid(raise_exception=True)
            control.paused = body.validated_data["paused"]
            control.changed_at, control.changed_by = timezone.now(), request.user
            control.save()
            record(request.user, ChangeRecord.Action.SUSPEND if control.paused else ChangeRecord.Action.REACTIVATE, "agents", object_label="All agents", note="Global pause" if control.paused else "Global resume")
        return Response({"paused": control.paused, "changed_at": control.changed_at})

    @extend_schema(request=IssueTokenSerializer, responses=AgentTokenSerializer)
    @action(detail=True, methods=["post"])
    def tokens(self, request, pk=None):
        agent = self.get_object()
        payload = IssueTokenSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        token, raw = AgentToken.issue(agent, payload.validated_data["label"], request.user)
        body = AgentTokenSerializer(token).data
        record(request.user, ChangeRecord.Action.CREATE, "agent-tokens", instance=token, after=body)
        # The raw token exists only in this response; the database keeps its hash.
        body["token"] = raw
        return Response(body, status=status.HTTP_201_CREATED)

    @extend_schema(request=None, responses=AgentTokenSerializer)
    @action(detail=True, methods=["post"], url_path=r"tokens/(?P<token_id>\d+)/revoke")
    def revoke_token(self, request, pk=None, token_id=None):
        token = AgentToken.objects.filter(agent=self.get_object(), pk=token_id).first()
        if token is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        if token.revoked_at is None:
            token.revoked_at = timezone.now()
            token.save(update_fields=["revoked_at"])
            record(request.user, ChangeRecord.Action.REVOKE, "agent-tokens", instance=token)
        return Response(AgentTokenSerializer(token).data)
