"""Virtual office: live counters, departments, active runs and the activity feed; the executive summary;
and the company profile of Settings."""

from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from governance.access import access_for
from governance.audit import record
from governance.models import Agent, AgentControl, Approval, ChangeRecord, CompanySettings, Membership
from governance.roles import OSRole
from hub import office
from hub.github import GitHubError
from hub.models import SecurityAlert
from infra.selectors import open_alert_counts
from os_ui.models import Product, PublishState
from work.engine import TaskStateError
from work.models import Department, Event, Objective, Run, Task

from api.errors import conflict, github_failed
from api.permissions import IsOwner, IsVerifiedOSUser
from api.work import RunSerializer, person_name

User = get_user_model()
FEED_SIZE = 40
ACTIVE = (Task.Status.IN_PROGRESS, Task.Status.QUEUED, Task.Status.RUNNING)


class OfficeReader(IsVerifiedOSUser):
    """The owner, and read-only users, who see everything without editing."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        access = access_for(request.user)
        return access.is_owner or access.role == OSRole.READ_ONLY


def _today_start():
    return timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)


def _feed():
    items = []
    for event in Event.objects.select_related("actor", "product")[:FEED_SIZE]:
        items.append(
            {
                "id": f"event-{event.pk}",
                "kind": "event",
                "name": event.name,
                "at": event.created_at,
                "actor": person_name(event.actor),
                "product": event.product.name if event.product_id else None,
                "payload": event.payload,
            }
        )
    for run in Run.objects.select_related("agent", "task").exclude(source=Run.Source.QUEUE)[:FEED_SIZE]:
        items.append(
            {
                "id": f"run-{run.pk}",
                "kind": "run",
                "name": f"run.{run.status}",
                "at": run.finished_at or run.started_at,
                "actor": run.agent.name if run.agent_id else None,
                "product": None,
                "payload": {"title": run.label, "url": run.url, "run": run.pk},
            }
        )
    items.sort(key=lambda item: item["at"], reverse=True)
    return items[:FEED_SIZE]


def _departments(today):
    agents = list(Agent.objects.select_related("user"))
    running = set(Run.objects.filter(status__in=[Run.Status.QUEUED, Run.Status.RUNNING]).exclude(agent=None).values_list("agent_id", flat=True))
    people = list(Membership.objects.filter(status=Membership.Status.ACTIVE, user__is_active=True).exclude(departments=[]).select_related("user"))
    task_counts = {
        row["department"]: row
        for row in Task.objects.values("department").annotate(
            in_progress=Count("id", filter=Q(status__in=ACTIVE)),
            done_today=Count("id", filter=Q(status=Task.Status.DONE, completed_at__gte=today)),
            open=Count("id", filter=Q(status__in=Task.OPEN)),
        )
    }
    result = []
    for value, label in Department.choices:
        counts = task_counts.get(value, {})
        result.append(
            {
                "key": value,
                "label": label,
                "agents": [
                    {"id": agent.pk, "name": agent.name, "paused": agent.paused, "working": agent.pk in running, "autonomy_level": agent.autonomy_level}
                    for agent in agents
                    if agent.department == value
                ],
                "people": [{"id": member.user_id, "name": person_name(member.user)} for member in people if value in member.departments],
                "tasks_in_progress": counts.get("in_progress", 0),
                "tasks_open": counts.get("open", 0),
                "completed_today": counts.get("done_today", 0),
            }
        )
    return result


@extend_schema(tags=["office"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([OfficeReader])
def office_overview(request):
    """Everything the virtual office shows; the front polls it to stay live."""
    today = _today_start()
    active_runs = Run.objects.select_related("agent", "task").filter(status__in=[Run.Status.QUEUED, Run.Status.RUNNING])
    working_agents = active_runs.exclude(agent=None).values("agent").distinct().count()
    return Response(
        {
            "generated_at": timezone.now(),
            "agents_paused": AgentControl.current().paused,
            "counters": {
                "active_agents": working_agents,
                "tasks_in_progress": Task.objects.filter(status__in=ACTIVE).count(),
                "completed_today": Task.objects.filter(status=Task.Status.DONE, completed_at__gte=today).count(),
                "pending_approvals": Approval.objects.filter(status=Approval.Status.PENDING).count(),
            },
            "active_runs": RunSerializer(active_runs[:50], many=True).data,
            "departments": _departments(today),
            "feed": _feed(),
        }
    )


@extend_schema(tags=["office"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([OfficeReader])
def executive_summary(request):
    """Minimal executive dashboard: products, active work, alerts and pending decisions."""
    alerts = SecurityAlert.objects.values("severity").annotate(total=Count("id"))
    return Response(
        {
            "products": {
                "active": Product.objects.filter(state=PublishState.ACTIVE).count(),
                "total": Product.objects.count(),
            },
            "work": {
                "objectives_running": Objective.objects.filter(status=Objective.Status.RUNNING).count(),
                "tasks_open": Task.objects.filter(status__in=Task.OPEN).count(),
                "tasks_failed": Task.objects.filter(status=Task.Status.FAILED).count(),
                "runs_active": Run.objects.filter(status__in=[Run.Status.QUEUED, Run.Status.RUNNING]).count(),
            },
            "alerts": {
                "security": {row["severity"]: row["total"] for row in alerts},
                "operations": open_alert_counts(),
            },
            "decisions": {
                "approvals": Approval.objects.filter(status=Approval.Status.PENDING).count(),
                "plans": Objective.objects.filter(status=Objective.Status.PROPOSED).count(),
            },
        }
    )


class CompanySerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanySettings
        fields = ["name", "legal_name", "tax_id", "country", "default_currency", "website", "ai_budget_per_month_usd", "updated_at"]
        read_only_fields = ["updated_at"]

    def validate_country(self, value):
        if value and (len(value) != 2 or not value.isalpha()):
            raise serializers.ValidationError("Two-letter ISO country code.")
        return value.upper()

    def validate_default_currency(self, value):
        if value and (len(value) != 3 or not value.isalpha()):
            raise serializers.ValidationError("Three-letter ISO currency code.")
        return value.upper()


@extend_schema(tags=["office"], request=CompanySerializer, responses=CompanySerializer)
@api_view(["GET", "PUT", "PATCH"])
@permission_classes([IsOwner])
def company_settings(request):
    company = CompanySettings.current()
    if request.method in ("PUT", "PATCH"):
        before = CompanySerializer(company).data
        serializer = CompanySerializer(company, data=request.data, partial=request.method == "PATCH")
        serializer.is_valid(raise_exception=True)
        company = serializer.save()
        record(request.user, ChangeRecord.Action.UPDATE, "company", instance=company, object_label=company.name or "Company", before=before, after=CompanySerializer(company).data)
    return Response(CompanySerializer(company).data)


@extend_schema(tags=["office"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([IsOwner])
def roles_matrix(request):
    """The read-only permission matrix of Users and roles, from governance.roles."""
    from governance.roles import ALLOWED_SECTIONS, REQUESTABLE_SECTIONS, Section

    rows = [{"role": OSRole.OWNER.value, "sections": list(Section.values), "requestable": [], "writes_directly": True}]
    for role in (OSRole.DEVELOPMENT, OSRole.COMMERCIAL, OSRole.READ_ONLY):
        rows.append(
            {
                "role": role.value,
                "sections": [section.value for section in Section if section in ALLOWED_SECTIONS[role]],
                "requestable": [section.value for section in Section if section in REQUESTABLE_SECTIONS.get(role, set())],
                "writes_directly": False,
            }
        )
    return Response({"sections": list(Section.values), "roles": rows})


class AgentMessageSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=4000, trim_whitespace=True)
    repository = serializers.CharField(max_length=140, required=False, allow_blank=True, default="")


class OfficeTalker(OfficeReader):
    """Everyone who sees the office reads the conversation; only the owner talks to agents."""

    def has_permission(self, request, view):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return super().has_permission(request, view)
        return IsOwner().has_permission(request, view)


@extend_schema(tags=["office"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([OfficeReader])
def office_floor(request):
    """The office floor: every agent at its desk with its state and current run, and the latest messages.

    The front polls it every few seconds to animate the agents.
    """
    return Response(office.floor())


@extend_schema(tags=["office"], request=AgentMessageSerializer, responses=OpenApiTypes.OBJECT)
@api_view(["GET", "POST"])
@permission_classes([OfficeTalker])
def agent_messages(request, pk):
    """The conversation with one agent. POST hands it a message: a new task, or an instruction for its run."""
    agent = get_object_or_404(Agent.objects.select_related("user"), pk=pk)
    if request.method == "GET":
        messages = agent.messages.select_related("agent", "author")[:100]
        return Response([office.serialize(message) for message in reversed(messages)])
    body = AgentMessageSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    try:
        message = office.send(agent, request.user, body.validated_data["text"], body.validated_data["repository"])
    except TaskStateError as exc:
        return conflict(exc, "invalid_state")
    except GitHubError as exc:
        return github_failed(exc)
    record(request.user, ChangeRecord.Action.CREATE, "office", instance=message, object_label=agent.name, note=message.text[:200])
    return Response(office.serialize(message), status=201)
