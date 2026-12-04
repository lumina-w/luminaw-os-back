"""Objectives, tasks and automations (schedules, triggers, runs and the event log)."""

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Count, Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from governance.access import access_for, account_status, is_agent
from governance.audit import record
from governance.models import Agent, ChangeRecord
from governance.roles import ROLE_GROUPS, OSRole
from hub import dispatch as hub_dispatch
from hub import runs as hub_runs
from hub.github import GitHubError
from work import engine
from work.actions import REGISTRY
from work.events import CATALOG
from work.models import Department, Event, Objective, Priority, Run, Schedule, Task, Trigger

from .permissions import IsOwner, IsVerifiedOSUser

User = get_user_model()
MAX_RESULTS = 500


def _limit(request, default=100):
    try:
        return max(1, min(int(request.query_params.get("limit", default)), MAX_RESULTS))
    except ValueError:
        return default


def person_name(user):
    if user is None:
        return None
    agent = Agent.objects.filter(user=user).only("name").first()
    if agent is not None:
        return agent.name
    return user.get_full_name().strip() or user.email or user.get_username()


def assignable_users():
    """Active people and agents with an OS role whose account is usable."""
    with_role = User.objects.filter(groups__name__in=ROLE_GROUPS).values("pk")
    users = User.objects.filter(Q(pk__in=with_role) | Q(is_superuser=True), is_active=True).order_by("email", "pk")
    return [user for user in users if account_status(user) in ("owner", "active")]


def _check(instance):
    try:
        instance.clean()
    except DjangoValidationError as exc:
        raise serializers.ValidationError(exc.message_dict) from exc


class EvidenceSerializer(serializers.Serializer):
    label = serializers.CharField(max_length=120)
    url = serializers.URLField(max_length=500)


class TaskSerializer(serializers.ModelSerializer):
    objective_title = serializers.CharField(source="objective.title", read_only=True, default=None)
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    assignee_name = serializers.SerializerMethodField()
    assignee_kind = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()
    completed_by_name = serializers.SerializerMethodField()
    dependencies = serializers.SerializerMethodField()
    automated = serializers.BooleanField(read_only=True)
    evidence = EvidenceSerializer(many=True, required=False)
    can = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = [
            "id",
            "title",
            "description",
            "objective",
            "objective_title",
            "department",
            "product",
            "product_name",
            "assignee",
            "assignee_name",
            "assignee_kind",
            "priority",
            "status",
            "due_date",
            "depends_on",
            "dependencies",
            "evidence",
            "automated",
            "action",
            "params",
            "result",
            "max_attempts",
            "attempts",
            "next_attempt_at",
            "schedule",
            "trigger",
            "event",
            "created_by_name",
            "created_at",
            "updated_at",
            "completed_at",
            "completed_by_name",
            "external_ref",
            "can",
        ]
        read_only_fields = [
            "external_ref",
            "status",
            "result",
            "attempts",
            "next_attempt_at",
            "schedule",
            "trigger",
            "event",
            "created_at",
            "updated_at",
            "completed_at",
        ]
        extra_kwargs = {"depends_on": {"required": False}}

    def get_assignee_name(self, obj) -> str | None:
        return person_name(obj.assignee)

    def get_assignee_kind(self, obj) -> str | None:
        if obj.assignee is None:
            return None
        return "agent" if is_agent(obj.assignee) else "human"

    def get_created_by_name(self, obj) -> str | None:
        return person_name(obj.created_by)

    def get_completed_by_name(self, obj) -> str | None:
        return person_name(obj.completed_by)

    def get_dependencies(self, obj) -> list[dict]:
        return [{"id": item.pk, "title": item.title, "status": item.status} for item in obj.depends_on.all()]

    def get_can(self, obj) -> dict:
        request = self.context.get("request")
        user = getattr(request, "user", None)
        access = access_for(user) if user is not None else None
        owner = bool(access and access.is_owner)
        handles = owner or (user is not None and obj.assignee_id == user.pk)
        manual_open = not obj.automated and obj.status in (Task.Status.TODO, Task.Status.IN_PROGRESS, Task.Status.BLOCKED)
        return {
            "edit": owner and obj.status not in Task.CLOSED,
            "start": handles and not obj.automated and obj.status in (Task.Status.TODO, Task.Status.BLOCKED),
            "block": handles and not obj.automated and obj.status in (Task.Status.TODO, Task.Status.IN_PROGRESS),
            "complete": handles and manual_open,
            "cancel": owner and obj.status not in Task.CLOSED and obj.status != Task.Status.RUNNING,
            "retry": owner and obj.automated and obj.status == Task.Status.FAILED,
        }

    def validate_assignee(self, user):
        if user is not None and user.pk not in {item.pk for item in assignable_users()}:
            raise serializers.ValidationError("Not an active person or agent.")
        return user

    def validate(self, attrs):
        instance = self.instance
        if instance is not None:
            for field in ("action", "params", "max_attempts"):
                if field in attrs and attrs[field] != getattr(instance, field):
                    raise serializers.ValidationError({field: "Set when the task is created."})
        depends_on = attrs.get("depends_on")
        if depends_on and instance is not None:
            if any(item.pk == instance.pk for item in depends_on) or _reaches(depends_on, instance.pk):
                raise serializers.ValidationError({"depends_on": "This would create a dependency cycle."})
        if "evidence" in attrs:
            attrs["evidence"] = [dict(item) for item in attrs["evidence"]]
        probe = Task(action=attrs.get("action", getattr(instance, "action", "")), params=attrs.get("params", getattr(instance, "params", {})))
        _check(probe)
        return attrs


    def update(self, instance, validated_data):
        depends_on = validated_data.pop("depends_on", None)
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        if depends_on is not None:
            instance.depends_on.set(depends_on)
        return instance


def _reaches(tasks, target_id):
    """True when target_id is reachable from tasks through depends_on."""
    seen, frontier = set(), [item.pk for item in tasks]
    while frontier:
        current = frontier.pop()
        if current == target_id:
            return True
        if current in seen:
            continue
        seen.add(current)
        frontier.extend(Task.objects.filter(pk=current).values_list("depends_on", flat=True).exclude(depends_on=None))
    return False


class InterventionSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=2000)


class RunSerializer(serializers.ModelSerializer):
    task_title = serializers.CharField(source="label", read_only=True)
    agent_name = serializers.CharField(source="agent.name", read_only=True, default=None)
    duration_ms = serializers.IntegerField(read_only=True, allow_null=True)

    class Meta:
        model = Run
        fields = [
            "id",
            "task",
            "task_title",
            "agent",
            "agent_name",
            "source",
            "attempt",
            "action",
            "status",
            "started_at",
            "finished_at",
            "duration_ms",
            "output",
            "error",
            "model",
            "input_tokens",
            "output_tokens",
            "cost_usd",
            "external_id",
            "url",
            "evidence",
            "logs",
            "interventions",
            "cancel_requested",
        ]
        read_only_fields = fields


class HistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ChangeRecord
        fields = ["id", "created_at", "actor_label", "actor_kind", "action", "changes", "note"]
        read_only_fields = fields


class TaskDetailSerializer(TaskSerializer):
    runs = serializers.SerializerMethodField()
    history = serializers.SerializerMethodField()

    class Meta(TaskSerializer.Meta):
        fields = TaskSerializer.Meta.fields + ["runs", "history"]

    def get_runs(self, obj) -> list[dict]:
        return RunSerializer(obj.runs.all()[:50], many=True).data

    def get_history(self, obj) -> list[dict]:
        records = ChangeRecord.objects.filter(object_type="tasks", object_id=obj.pk).order_by("-created_at")[:100]
        return HistorySerializer(records, many=True).data


class CompleteSerializer(serializers.Serializer):
    evidence = EvidenceSerializer(many=True, required=False)
    note = serializers.CharField(required=False, allow_blank=True, max_length=1000)


def _snapshot(task):
    return {"status": task.status, "evidence": list(task.evidence), "attempts": task.attempts}


@extend_schema(
    tags=["work"],
    parameters=[
        OpenApiParameter("mine", bool, description="Only the tasks assigned to the caller."),
        OpenApiParameter("status", str, enum=Task.Status.values),
        OpenApiParameter("objective", int),
        OpenApiParameter("assignee", int),
        OpenApiParameter("product", int),
        OpenApiParameter("automated", bool),
        OpenApiParameter("open", bool, description="Only tasks not yet done, failed or cancelled."),
        OpenApiParameter("department", str, enum=Department.values),
    ],
)
class TaskViewSet(viewsets.ModelViewSet):
    """Every verified user reads the tasks assigned to them; read-only also reads the tasks of their products.
    Only the owner creates, edits and deletes tasks. The assignee or the owner moves a task for a person."""

    permission_classes = [IsVerifiedOSUser]

    def get_serializer_class(self):
        return TaskDetailSerializer if self.action == "retrieve" else TaskSerializer

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy", "cancel", "retry", "send_to_agent"):
            return [IsOwner()]
        return super().get_permissions()

    def get_queryset(self):
        tasks = Task.objects.select_related("objective", "product", "assignee", "created_by", "completed_by").prefetch_related("depends_on")
        if getattr(self, "swagger_fake_view", False):
            return tasks.none()
        user = self.request.user
        access = access_for(user)
        if not access.is_owner:
            visible = Q(assignee=user)
            if access.role == OSRole.READ_ONLY:
                scoped = access.scope(Task.objects.all(), "product", include_unassigned=True).values("pk")
                visible |= Q(pk__in=scoped)
            tasks = tasks.filter(visible)
        params = self.request.query_params
        if params.get("mine") in ("1", "true"):
            tasks = tasks.filter(assignee=user)
        if params.get("status") in Task.Status.values:
            tasks = tasks.filter(status=params["status"])
        if params.get("open") in ("1", "true"):
            tasks = tasks.filter(status__in=Task.OPEN)
        if params.get("automated") in ("1", "true"):
            tasks = tasks.exclude(action="")
        elif params.get("automated") in ("0", "false"):
            tasks = tasks.filter(action="")
        if params.get("department") in Department.values:
            tasks = tasks.filter(department=params["department"])
        for field in ("objective", "assignee", "product"):
            if params.get(field, "").isdigit():
                tasks = tasks.filter(**{f"{field}_id": int(params[field])})
        return tasks

    def perform_create(self, serializer):
        data = dict(serializer.validated_data)
        depends_on = data.pop("depends_on", [])
        evidence = data.pop("evidence", [])
        with transaction.atomic():
            task = engine.spawn(depends_on=depends_on, evidence=evidence, created_by=self.request.user, **data)
            serializer.instance = task
            record(self.request.user, ChangeRecord.Action.CREATE, "tasks", instance=task, after=TaskSerializer(task).data, product_id=task.product_id)

    def perform_update(self, serializer):
        before = TaskSerializer(serializer.instance).data
        with transaction.atomic():
            task = serializer.save()
            after = TaskSerializer(task).data
            record(self.request.user, ChangeRecord.Action.UPDATE, "tasks", instance=task, before=before, after=after, product_id=task.product_id)

    def perform_destroy(self, instance):
        before, object_id, product_id = TaskSerializer(instance).data, instance.pk, instance.product_id
        with transaction.atomic():
            instance.delete()
            record(self.request.user, ChangeRecord.Action.DELETE, "tasks", object_id=object_id, object_label=before["title"], before=before, product_id=product_id)

    def _transition(self, request, move, note="", **kwargs):
        task = self.get_object()
        access = access_for(request.user)
        if not access.is_owner and task.assignee_id != request.user.pk:
            return Response({"detail": "Only the assignee or the owner can move this task.", "code": "not_assignee"}, status=status.HTTP_403_FORBIDDEN)
        before = _snapshot(task)
        try:
            with transaction.atomic():
                move(task, **kwargs)
                record(request.user, ChangeRecord.Action.UPDATE, "tasks", instance=task, before=before, after=_snapshot(task), product_id=task.product_id, note=note)
        except engine.TaskStateError as exc:
            return Response({"detail": str(exc), "code": "invalid_state"}, status=status.HTTP_409_CONFLICT)
        task.refresh_from_db()
        return Response(TaskDetailSerializer(task, context={"request": request}).data)

    @extend_schema(request=None, responses=TaskDetailSerializer)
    @action(detail=True, methods=["post"])
    def start(self, request, pk=None):
        return self._transition(request, lambda task: engine.start(task, request.user))

    @extend_schema(request=None, responses=TaskDetailSerializer)
    @action(detail=True, methods=["post"])
    def block(self, request, pk=None):
        return self._transition(request, lambda task: engine.block(task, request.user))

    @extend_schema(request=CompleteSerializer, responses=TaskDetailSerializer)
    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        body = CompleteSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        evidence = [dict(item) for item in body.validated_data.get("evidence", [])]
        return self._transition(request, lambda task: engine.complete(task, request.user, evidence), note=body.validated_data.get("note", ""))

    @extend_schema(request=None, responses=TaskDetailSerializer)
    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        return self._transition(request, lambda task: engine.cancel(task, request.user))

    @extend_schema(request=None, responses=TaskDetailSerializer)
    @action(detail=True, methods=["post"])
    def retry(self, request, pk=None):
        return self._transition(request, engine.retry)

    @extend_schema(request=None, responses=TaskDetailSerializer)
    @action(detail=True, methods=["post"], url_path="dispatch", permission_classes=[IsOwner])
    def send_to_agent(self, request, pk=None):
        """Hand the task to its agent: a GitHub agent gets an issue with its trigger label."""
        try:
            return self._transition(request, lambda task: hub_dispatch.dispatch(task, request.user), note="Dispatched to agent")
        except GitHubError as exc:
            return Response({"detail": str(exc), "code": "github_error"}, status=status.HTTP_502_BAD_GATEWAY)


class ObjectiveSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    created_by_name = serializers.SerializerMethodField()
    task_total = serializers.IntegerField(read_only=True, default=0)
    task_done = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Objective
        fields = [
            "id",
            "title",
            "description",
            "status",
            "product",
            "product_name",
            "created_by_name",
            "created_at",
            "updated_at",
            "completed_at",
            "task_total",
            "task_done",
            "plan",
            "plan_run",
            "report",
        ]
        read_only_fields = ["created_at", "updated_at", "completed_at", "plan", "plan_run", "report"]

    def get_created_by_name(self, obj) -> str | None:
        return person_name(obj.created_by)


class DirectionReader(IsVerifiedOSUser):
    """Objectives: the owner, and read-only users for reading."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        access = access_for(request.user)
        if access.is_owner:
            return True
        return access.role == OSRole.READ_ONLY and request.method in ("GET", "HEAD", "OPTIONS")


@extend_schema(tags=["work"], parameters=[OpenApiParameter("status", str, enum=Objective.Status.values)])
class ObjectiveViewSet(viewsets.ModelViewSet):
    serializer_class = ObjectiveSerializer
    permission_classes = [DirectionReader]

    def get_queryset(self):
        objectives = Objective.objects.select_related("product", "created_by").annotate(
            task_total=Count("tasks", filter=~Q(tasks__status=Task.Status.CANCELLED), distinct=True),
            task_done=Count("tasks", filter=Q(tasks__status=Task.Status.DONE), distinct=True),
        )
        if getattr(self, "swagger_fake_view", False):
            return objectives.none()
        access = access_for(self.request.user)
        objectives = access.scope(objectives, "product", include_unassigned=True)
        if self.request.query_params.get("status") in Objective.Status.values:
            objectives = objectives.filter(status=self.request.query_params["status"])
        return objectives

    def perform_create(self, serializer):
        objective = serializer.save(created_by=self.request.user)
        record(self.request.user, ChangeRecord.Action.CREATE, "objectives", instance=objective, after=serializer.data, product_id=objective.product_id)

    def perform_update(self, serializer):
        before = ObjectiveSerializer(serializer.instance).data
        objective = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, "objectives", instance=objective, before=before, after=ObjectiveSerializer(objective).data, product_id=objective.product_id)

    def perform_destroy(self, instance):
        before, object_id, product_id = ObjectiveSerializer(instance).data, instance.pk, instance.product_id
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, "objectives", object_id=object_id, object_label=before["title"], before=before, product_id=product_id)


TEMPLATE_FIELDS = ["task_title", "task_description", "department", "product", "assignee", "priority", "action", "params", "max_attempts"]


class TemplateSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    assignee_name = serializers.SerializerMethodField()

    def get_assignee_name(self, obj) -> str | None:
        return person_name(obj.assignee)

    def validate_assignee(self, user):
        if user is not None and user.pk not in {item.pk for item in assignable_users()}:
            raise serializers.ValidationError("Not an active person or agent.")
        return user

    def validate(self, attrs):
        probe = self.Meta.model(**{**{f: getattr(self.instance, f) for f in self.Meta.probe if self.instance is not None}, **attrs})
        _check(probe)
        return attrs


class ScheduleSerializer(TemplateSerializer):
    class Meta:
        model = Schedule
        probe = ["name", "cron", *TEMPLATE_FIELDS]
        fields = ["id", "name", "cron", "enabled", "next_run_at", "last_run_at", "created_at", *TEMPLATE_FIELDS, "product_name", "assignee_name"]
        read_only_fields = ["next_run_at", "last_run_at", "created_at"]


class TriggerSerializer(TemplateSerializer):
    product_filter_name = serializers.CharField(source="product_filter.name", read_only=True, default=None)

    class Meta:
        model = Trigger
        probe = ["name", "event_name", "product_filter", *TEMPLATE_FIELDS]
        fields = [
            "id",
            "name",
            "event_name",
            "product_filter",
            "product_filter_name",
            "enabled",
            "last_fired_at",
            "created_at",
            *TEMPLATE_FIELDS,
            "product_name",
            "assignee_name",
        ]
        read_only_fields = ["last_fired_at", "created_at"]


class AuditedOwnerViewSet(viewsets.ModelViewSet):
    permission_classes = [IsOwner]
    resource = ""

    def perform_create(self, serializer):
        instance = serializer.save(created_by=self.request.user)
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=instance, after=serializer.data)

    def perform_update(self, serializer):
        before = self.get_serializer(serializer.instance).data
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, self.resource, instance=instance, before=before, after=self.get_serializer(instance).data)

    def perform_destroy(self, instance):
        before, object_id = self.get_serializer(instance).data, instance.pk
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, self.resource, object_id=object_id, object_label=before["name"], before=before)


@extend_schema(tags=["work"])
class ScheduleViewSet(AuditedOwnerViewSet):
    serializer_class = ScheduleSerializer
    queryset = Schedule.objects.select_related("product", "assignee")
    resource = "schedules"

    def perform_update(self, serializer):
        # A changed cron or a re-enabled schedule counts from now.
        if {"cron", "enabled"} & set(serializer.validated_data):
            serializer.validated_data["next_run_at"] = None
        super().perform_update(serializer)

    @extend_schema(request=None, responses=TaskSerializer)
    @action(detail=True, methods=["post"], url_path="run")
    def run_now(self, request, pk=None):
        """Create the schedule's task now, outside its cron."""
        schedule = self.get_object()
        task = engine.spawn(schedule=schedule, created_by=request.user, **schedule.task_fields())
        record(request.user, ChangeRecord.Action.CREATE, "tasks", instance=task, after=TaskSerializer(task).data, product_id=task.product_id, note=f"Run now: {schedule.name}")
        return Response(TaskSerializer(task, context={"request": request}).data, status=status.HTTP_201_CREATED)


@extend_schema(tags=["work"])
class TriggerViewSet(AuditedOwnerViewSet):
    serializer_class = TriggerSerializer
    queryset = Trigger.objects.select_related("product", "assignee", "product_filter")
    resource = "triggers"


class EventSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    actor_name = serializers.SerializerMethodField()
    task_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Event
        fields = ["id", "name", "source", "payload", "product", "product_name", "actor_name", "object_type", "object_id", "created_at", "dispatched_at", "task_count"]
        read_only_fields = fields

    def get_actor_name(self, obj) -> str | None:
        return person_name(obj.actor)


@extend_schema(tags=["work"], parameters=[OpenApiParameter("name", str), OpenApiParameter("limit", int, description=f"Newest first, at most {MAX_RESULTS}.")])
class EventViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = EventSerializer
    permission_classes = [IsOwner]

    def get_queryset(self):
        events = Event.objects.select_related("product", "actor").annotate(task_count=Count("tasks"))
        if self.request.query_params.get("name"):
            events = events.filter(name=self.request.query_params["name"])
        return events

    def list(self, request, *args, **kwargs):
        events = self.get_queryset()[: _limit(request)]
        return Response(self.get_serializer(events, many=True).data)


@extend_schema(
    tags=["work"],
    parameters=[
        OpenApiParameter("status", str, enum=Run.Status.values),
        OpenApiParameter("source", str, enum=Run.Source.values),
        OpenApiParameter("task", int),
        OpenApiParameter("agent", int),
        OpenApiParameter("limit", int, description=f"Newest first, at most {MAX_RESULTS}."),
    ],
)
class RunViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = RunSerializer
    permission_classes = [IsOwner]

    def get_queryset(self):
        runs = Run.objects.select_related("task", "agent")
        params = self.request.query_params
        if params.get("status") in Run.Status.values:
            runs = runs.filter(status=params["status"])
        if params.get("source") in Run.Source.values:
            runs = runs.filter(source=params["source"])
        for field in ("task", "agent"):
            if params.get(field, "").isdigit():
                runs = runs.filter(**{f"{field}_id": int(params[field])})
        return runs

    def list(self, request, *args, **kwargs):
        runs = self.get_queryset()[: _limit(request)]
        return Response(self.get_serializer(runs, many=True).data)

    def _operate(self, request, operation, note):
        run = self.get_object()
        try:
            operation(run)
        except engine.TaskStateError as exc:
            return Response({"detail": str(exc), "code": "invalid_state"}, status=status.HTTP_409_CONFLICT)
        except GitHubError as exc:
            return Response({"detail": str(exc), "code": "github_error"}, status=status.HTTP_502_BAD_GATEWAY)
        record(request.user, ChangeRecord.Action.UPDATE, "runs", instance=run, object_label=run.label, note=note)
        run.refresh_from_db()
        return Response(RunSerializer(run).data)

    @extend_schema(request=None, responses=RunSerializer)
    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        return self._operate(request, lambda run: hub_runs.cancel(run, request.user), "Cancel")

    @extend_schema(request=InterventionSerializer, responses=RunSerializer)
    @action(detail=True, methods=["post"])
    def intervene(self, request, pk=None):
        body = InterventionSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        text = body.validated_data["text"]
        return self._operate(request, lambda run: hub_runs.intervene(run, request.user, text), text[:200])


@extend_schema(tags=["work"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([IsVerifiedOSUser])
def work_catalog(request):
    """What a task form can offer: events, actions with their params, departments, priorities and assignees."""
    owner = access_for(request.user).is_owner
    return Response(
        {
            "events": [{"name": name, "description": text} for name, text in CATALOG.items()],
            "actions": [
                {
                    "name": item.name,
                    "label": item.label,
                    "description": item.description,
                    "params": [{"name": key, "kind": spec.kind, "label": spec.label, "required": spec.required} for key, spec in item.params.items()],
                }
                for item in REGISTRY.values()
            ],
            "departments": [{"value": value, "label": label} for value, label in Department.choices],
            "priorities": [{"value": value, "label": label} for value, label in Priority.choices],
            "assignees": [{"id": user.pk, "name": person_name(user), "kind": "agent" if is_agent(user) else "human"} for user in assignable_users()] if owner else [],
        }
    )
