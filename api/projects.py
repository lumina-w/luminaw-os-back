"""Client projects with Scrum (stage 2.2). The owner and read-only users see every project; other people see
the projects they are members of. The owner and a project's product owner or scrum master manage it; any
member except client stakeholders works the backlog. The client report is approved by the owner."""

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import connection, transaction
from django.db.models import Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from governance.access import access_for
from governance.audit import record
from governance.models import ChangeRecord
from governance.roles import OSRole
from hub.github import GitHubError
from projects import actions as project_actions
from projects import services
from projects.models import ClientProject, Deliverable, Member, Milestone, Sprint, SprintReport, Story
from work import engine
from work.engine import TaskStateError
from work.models import Department

from api.errors import AGENT_FALLBACK, conflict, github_failed, public_detail
from api.offline import StaleVersionMixin
from api.permissions import IsOwner, IsVerifiedOSUser

User = get_user_model()
MANAGERS = {Member.Role.PRODUCT_OWNER, Member.Role.SCRUM_MASTER}
SAFE = ("GET", "HEAD", "OPTIONS")


def _sees_all(user):
    access = access_for(user)
    return access.is_owner or access.role == OSRole.READ_ONLY


def visible_projects(user):
    projects = ClientProject.objects.select_related("client", "product", "service")
    return projects if _sees_all(user) else projects.filter(members__user=user).distinct()


def _roles(project, user):
    return set(project.members.filter(user=user).values_list("role", flat=True))


def can_manage(project, user):
    return access_for(user).is_owner or bool(_roles(project, user) & MANAGERS)


def can_work(project, user):
    roles = _roles(project, user)
    return access_for(user).is_owner or bool(roles - {Member.Role.STAKEHOLDER})


def _person_name(user) -> str | None:
    return (user.get_full_name() or user.get_username()) if user else None


class ProjectReader(IsVerifiedOSUser):
    """Every verified person reaches the list; each queryset keeps them to their projects."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        return request.method in SAFE or access_for(request.user).role != OSRole.READ_ONLY


class ClientProjectSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source="client.name", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    service_name = serializers.CharField(source="service.name", read_only=True, default=None)
    repository_names = serializers.SlugRelatedField(source="repositories", slug_field="full_name", many=True, read_only=True)
    active_sprint = serializers.SerializerMethodField()

    class Meta:
        model = ClientProject
        fields = [
            "id", "name", "client", "client_name", "opportunity", "contract", "product", "product_name", "service", "service_name",
            "status", "description", "requirements", "start_date", "target_date", "sprint_length_days", "budget", "currency",
            "estimated_hours", "hourly_cost", "repository_names", "active_sprint", "created_at", "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]

    def get_active_sprint(self, obj) -> int | None:
        sprint = obj.sprints.filter(status=Sprint.Status.ACTIVE).first()
        return sprint.pk if sprint else None

    def validate_currency(self, value):
        return value.upper()

    def validate(self, attrs):
        if attrs.get("budget") is not None and not attrs.get("currency", getattr(self.instance, "currency", "")):
            raise serializers.ValidationError({"currency": "Required with a budget."})
        return attrs


@extend_schema(tags=["projects"], parameters=[OpenApiParameter("status", str), OpenApiParameter("client", int)])
class ClientProjectViewSet(StaleVersionMixin, viewsets.ModelViewSet):
    permission_classes = [ProjectReader]
    serializer_class = ClientProjectSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return ClientProject.objects.none()
        projects = visible_projects(self.request.user).prefetch_related("repositories")
        params = self.request.query_params
        if params.get("status") in ClientProject.Status.values:
            projects = projects.filter(status=params["status"])
        if params.get("client", "").isdigit():
            projects = projects.filter(client_id=int(params["client"]))
        return projects

    def perform_create(self, serializer):
        if not access_for(self.request.user).is_owner:
            raise PermissionDenied("Only the owner opens projects.")
        instance = serializer.save(created_by=self.request.user)
        record(self.request.user, ChangeRecord.Action.CREATE, "projects", instance=instance, object_label=instance.name, product_id=instance.product_id)

    def perform_update(self, serializer):
        if not can_manage(serializer.instance, self.request.user):
            raise PermissionDenied("Only the owner or the project's product owner or scrum master changes the project.")
        before = self.get_serializer(serializer.instance).data
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, "projects", instance=instance, before=before, after=self.get_serializer(instance).data, product_id=instance.product_id)

    def perform_destroy(self, instance):
        if not access_for(self.request.user).is_owner:
            raise PermissionDenied("Only the owner deletes projects.")
        pk, name, product_id = instance.pk, instance.name, instance.product_id
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, "projects", object_id=pk, object_label=name, product_id=product_id)

    @extend_schema(responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["get"])
    def figures(self, request, pk=None):
        return Response(services.project_figures(self.get_object()))

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["post"], url_path="write-stories")
    def write_stories(self, request, pk=None):
        """The product agent writes backlog stories from the requirements. Queued on PostgreSQL; inline locally."""
        project = self.get_object()
        if not can_manage(project, request.user):
            raise PermissionDenied("Only the owner or the project's product owner or scrum master asks for stories.")
        with transaction.atomic():
            task = engine.spawn(
                title=f"Write stories: {project.name}", department=Department.PRODUCT, product=project.product,
                action="agents.write_stories", params={"project": project.pk}, created_by=request.user, max_attempts=1,
            )
        if connection.vendor == "postgresql":
            return Response({"task": task.pk, "queued": True}, status=status.HTTP_202_ACCEPTED)
        run = engine.execute(task.pk)
        task.refresh_from_db()
        return Response({"task": task.pk, "queued": False, "status": task.status, "stories": (task.result or {}).get("stories", []), "error": public_detail(run.error, AGENT_FALLBACK) if run and run.error else ""})

    @extend_schema(request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["post"], url_path="repositories", permission_classes=[IsOwner])
    def create_repository(self, request, pk=None):
        project = self.get_object()
        template, name = str(request.data.get("template", "")), str(request.data.get("name", "")).strip()
        try:
            repository = services.create_repository(project, template, name)
        except TaskStateError as exc:
            return conflict(exc, "not_configured")
        except GitHubError as exc:
            return github_failed(exc)
        record(request.user, ChangeRecord.Action.CREATE, "repositories", instance=repository, object_label=repository.full_name, product_id=project.product_id, note=f"For project {project.name}")
        return Response({"full_name": repository.full_name, "html_url": repository.html_url}, status=status.HTTP_201_CREATED)


@extend_schema(tags=["projects"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([IsOwner])
def repository_templates(request):
    return Response({"owner": settings.GITHUB_PROJECT_OWNER, "templates": settings.GITHUB_PROJECT_TEMPLATES})


class _ProjectChild(StaleVersionMixin, viewsets.ModelViewSet):
    """Children of a project: filtered by ?project=, written by those the project allows."""

    permission_classes = [ProjectReader]
    model = None
    resource = ""
    write_check = staticmethod(can_manage)

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return self.model.objects.none()
        items = self.model.objects.filter(project__in=visible_projects(self.request.user))
        project = self.request.query_params.get("project", "")
        return items.filter(project_id=int(project)) if project.isdigit() else items

    def _check(self, project):
        if not self.write_check(project, self.request.user):
            raise PermissionDenied("You cannot change this project.")

    def perform_create(self, serializer):
        project = serializer.validated_data["project"]
        if not visible_projects(self.request.user).filter(pk=project.pk).exists():
            raise PermissionDenied("You cannot change this project.")
        self._check(project)
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=instance, object_label=str(instance)[:200], product_id=project.product_id)

    def perform_update(self, serializer):
        self._check(serializer.instance.project)
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, self.resource, instance=instance, object_label=str(instance)[:200], product_id=instance.project.product_id)

    def perform_destroy(self, instance):
        self._check(instance.project)
        pk, label, product_id = instance.pk, str(instance)[:200], instance.project.product_id
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, self.resource, object_id=pk, object_label=label, product_id=product_id)


class MemberSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()
    is_agent = serializers.SerializerMethodField()

    class Meta:
        model = Member
        fields = ["id", "project", "user", "name", "is_agent", "role"]

    def get_name(self, obj) -> str:
        return _person_name(obj.user) or ""

    def get_is_agent(self, obj) -> bool:
        return hasattr(obj.user, "os_agent")


@extend_schema(tags=["projects"], parameters=[OpenApiParameter("project", int)])
class MemberViewSet(_ProjectChild):
    serializer_class = MemberSerializer
    model = Member
    resource = "project-members"

    def get_queryset(self):
        return super().get_queryset().select_related("user__os_agent")


class DeliverableSerializer(serializers.ModelSerializer):
    class Meta:
        model = Deliverable
        fields = ["id", "project", "title", "due_date", "status", "url", "delivered_at", "updated_at"]


@extend_schema(tags=["projects"], parameters=[OpenApiParameter("project", int)])
class DeliverableViewSet(_ProjectChild):
    serializer_class = DeliverableSerializer
    model = Deliverable
    resource = "deliverables"


class MilestoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = Milestone
        fields = ["id", "project", "title", "date", "reached", "updated_at"]


@extend_schema(tags=["projects"], parameters=[OpenApiParameter("project", int)])
class MilestoneViewSet(_ProjectChild):
    serializer_class = MilestoneSerializer
    model = Milestone
    resource = "milestones"


class StorySerializer(serializers.ModelSerializer):
    title = serializers.CharField(source="task.title", max_length=200)
    description = serializers.CharField(source="task.description", required=False, allow_blank=True)
    assignee = serializers.PrimaryKeyRelatedField(source="task.assignee", queryset=User.objects.filter(is_active=True), required=False, allow_null=True)
    assignee_name = serializers.SerializerMethodField()
    task = serializers.IntegerField(source="task_id", read_only=True)
    status = serializers.CharField(source="task.status", read_only=True)

    class Meta:
        model = Story
        fields = [
            "id", "project", "task", "title", "description", "status", "assignee", "assignee_name", "sprint", "acceptance_criteria",
            "points", "estimate_hours", "actual_hours", "rank", "written_by_agent", "created_at", "updated_at",
        ]
        read_only_fields = ["sprint", "written_by_agent", "created_at"]

    def get_assignee_name(self, obj) -> str | None:
        return _person_name(obj.task.assignee)

    def validate_acceptance_criteria(self, value):
        if not isinstance(value, list) or not all(isinstance(line, str) for line in value):
            raise serializers.ValidationError("A list of sentences.")
        return value

    def create(self, validated):
        task_fields = validated.pop("task", {})
        return services.add_story(
            validated["project"], self.context["request"].user, title=task_fields["title"], description=task_fields.get("description", ""),
            acceptance_criteria=validated.get("acceptance_criteria", []), points=validated.get("points"),
            estimate_hours=validated.get("estimate_hours"), assignee=task_fields.get("assignee"),
        )

    def update(self, instance, validated):
        task_fields = validated.pop("task", {})
        if "project" in validated and validated["project"] != instance.project:
            raise serializers.ValidationError({"project": "A story stays in its project."})
        for field, value in validated.items():
            setattr(instance, field, value)
        instance.save()
        for field, value in task_fields.items():
            setattr(instance.task, field, value)
        if task_fields:
            instance.task.save()
        return instance


class MoveSerializer(serializers.Serializer):
    sprint = serializers.PrimaryKeyRelatedField(queryset=Sprint.objects.all(), allow_null=True)


@extend_schema(tags=["projects"], parameters=[OpenApiParameter("project", int), OpenApiParameter("sprint", str, description="A sprint id, or 'backlog'.")])
class StoryViewSet(_ProjectChild):
    serializer_class = StorySerializer
    model = Story
    resource = "stories"
    write_check = staticmethod(can_work)

    def get_queryset(self):
        stories = super().get_queryset().select_related("task__assignee")
        sprint = self.request.query_params.get("sprint", "")
        if sprint == "backlog":
            return stories.filter(sprint=None)
        return stories.filter(sprint_id=int(sprint)) if sprint.isdigit() else stories

    @extend_schema(request=MoveSerializer, responses=StorySerializer)
    @action(detail=True, methods=["post"])
    def move(self, request, pk=None):
        story = self.get_object()
        if not can_manage(story.project, request.user):
            raise PermissionDenied("Only the owner or the project's product owner or scrum master plans sprints.")
        data = MoveSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            services.move_story(story, data.validated_data["sprint"])
        except TaskStateError as exc:
            return conflict(exc, "invalid_state")
        record(request.user, ChangeRecord.Action.UPDATE, "stories", instance=story, object_label=story.task.title, note=f"Moved to {story.sprint or 'backlog'}")
        return Response(StorySerializer(story, context={"request": request}).data)


class SprintSerializer(serializers.ModelSerializer):
    points_planned = serializers.SerializerMethodField()
    points_done = serializers.SerializerMethodField()
    report = serializers.SerializerMethodField()

    class Meta:
        model = Sprint
        fields = [
            "id", "project", "number", "goal", "start_date", "end_date", "status", "review_notes", "went_well", "to_improve",
            "action_items", "closed_at", "points_planned", "points_done", "report", "updated_at",
        ]
        read_only_fields = ["number", "status", "review_notes", "went_well", "to_improve", "action_items", "closed_at"]

    def get_points_planned(self, obj) -> int:
        return sum(story.points or 0 for story in obj.stories.all())

    def get_points_done(self, obj) -> int:
        return sum(story.points or 0 for story in obj.stories.filter(task__status="done"))

    def get_report(self, obj) -> int | None:
        report = SprintReport.objects.filter(sprint=obj).first()
        return report.pk if report else None

    def create(self, validated):
        return services.plan_sprint(validated["project"], goal=validated.get("goal", ""), start_date=validated.get("start_date"))


class ReviewSerializer(serializers.Serializer):
    notes = serializers.CharField(allow_blank=True)


class RetroSerializer(serializers.Serializer):
    went_well = serializers.CharField(allow_blank=True, required=False)
    to_improve = serializers.CharField(allow_blank=True, required=False)
    action_items = serializers.CharField(allow_blank=True, required=False)


@extend_schema(tags=["projects"], parameters=[OpenApiParameter("project", int)])
class SprintViewSet(_ProjectChild):
    serializer_class = SprintSerializer
    model = Sprint
    resource = "sprints"

    def get_serializer(self, *args, **kwargs):
        serializer = super().get_serializer(*args, **kwargs)
        if self.action == "create":
            # Planning picks the dates from the last sprint and the project's sprint length.
            serializer.fields["start_date"].required = False
            serializer.fields["end_date"].required = False
        return serializer

    def _transition(self, request, move, note):
        sprint = self.get_object()
        self._check(sprint.project)
        try:
            result = move(sprint)
        except TaskStateError as exc:
            return conflict(exc, "invalid_state")
        record(request.user, ChangeRecord.Action.UPDATE, "sprints", instance=sprint, object_label=str(sprint), product_id=sprint.project.product_id, note=note)
        data = SprintSerializer(Sprint.objects.get(pk=sprint.pk)).data
        return Response({**data, "returned_to_backlog": result} if isinstance(result, list) else data)

    @extend_schema(request=None, responses=SprintSerializer)
    @action(detail=True, methods=["post"])
    def start(self, request, pk=None):
        return self._transition(request, services.start_sprint, "Sprint started")

    @extend_schema(request=ReviewSerializer, responses=SprintSerializer)
    @action(detail=True, methods=["post"])
    def review(self, request, pk=None):
        data = ReviewSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        return self._transition(request, lambda sprint: services.review_sprint(sprint, data.validated_data["notes"]), "Sprint review")

    @extend_schema(request=RetroSerializer, responses=SprintSerializer)
    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        data = RetroSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        return self._transition(request, lambda sprint: services.close_sprint(sprint, **data.validated_data), "Retrospective and close")

    @extend_schema(responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["get"])
    def board(self, request, pk=None):
        columns = services.board(self.get_object())
        return Response({key: StorySerializer(stories, many=True, context={"request": request}).data for key, stories in columns.items()})

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["post"], url_path="report")
    def compose_report(self, request, pk=None):
        """Write (or rewrite) the client report of the sprint as a draft for approval."""
        sprint = self.get_object()
        self._check(sprint.project)
        if SprintReport.objects.filter(sprint=sprint, status=SprintReport.Status.SENT).exists():
            return Response({"detail": "A sent report cannot change.", "code": "invalid_state"}, status=status.HTTP_409_CONFLICT)
        report = project_actions.compose_report(sprint)
        record(request.user, ChangeRecord.Action.UPDATE, "sprint-reports", instance=report, object_label=str(report), product_id=sprint.project.product_id, note="Report drafted")
        return Response(SprintReportSerializer(report).data)


class SprintReportSerializer(serializers.ModelSerializer):
    project = serializers.IntegerField(source="sprint.project_id", read_only=True)
    sprint_number = serializers.IntegerField(source="sprint.number", read_only=True)
    approved_by_name = serializers.SerializerMethodField()

    class Meta:
        model = SprintReport
        fields = ["id", "sprint", "sprint_number", "project", "body", "status", "written_by_agent", "approved_by_name", "approved_at", "sent_at", "updated_at"]
        read_only_fields = ["sprint", "status", "written_by_agent", "approved_at", "sent_at", "updated_at"]

    def get_approved_by_name(self, obj) -> str | None:
        return _person_name(obj.approved_by)


@extend_schema(tags=["projects"], parameters=[OpenApiParameter("project", int)])
class SprintReportViewSet(StaleVersionMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    permission_classes = [ProjectReader]
    serializer_class = SprintReportSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return SprintReport.objects.none()
        reports = SprintReport.objects.filter(sprint__project__in=visible_projects(self.request.user)).select_related("sprint", "approved_by")
        project = self.request.query_params.get("project", "")
        return reports.filter(sprint__project_id=int(project)) if project.isdigit() else reports

    def update(self, request, *args, **kwargs):
        report = self.get_object()
        if not can_manage(report.sprint.project, request.user):
            raise PermissionDenied("You cannot change this project.")
        body = str(request.data.get("body", ""))
        if not body.strip():
            return Response({"body": ["Required."]}, status=status.HTTP_400_BAD_REQUEST)
        try:
            services.edit_report(report, body)
        except TaskStateError as exc:
            return conflict(exc, "invalid_state")
        record(request.user, ChangeRecord.Action.UPDATE, "sprint-reports", instance=report, object_label=str(report), note="Report edited")
        return Response(SprintReportSerializer(report).data)

    def _move(self, request, move, note, action_name=ChangeRecord.Action.UPDATE):
        report = self.get_object()
        try:
            move(report)
        except TaskStateError as exc:
            return conflict(exc, "invalid_state")
        record(request.user, action_name, "sprint-reports", instance=report, object_label=str(report), note=note)
        return Response(SprintReportSerializer(report).data)

    @extend_schema(request=None, responses=SprintReportSerializer)
    @action(detail=True, methods=["post"], permission_classes=[IsOwner])
    def approve(self, request, pk=None):
        return self._move(request, lambda report: services.approve_report(report, request.user), "Approved for the client", ChangeRecord.Action.APPROVE)

    @extend_schema(request=None, responses=SprintReportSerializer)
    @action(detail=True, methods=["post"], url_path="mark-sent")
    def mark_sent(self, request, pk=None):
        report = self.get_object()
        if not can_manage(report.sprint.project, request.user):
            raise PermissionDenied("You cannot change this project.")
        return self._move(request, services.mark_report_sent, "Sent to the client")


@extend_schema(tags=["projects"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([IsVerifiedOSUser])
def team_candidates(request):
    """People and agents who may join a project team (owner only lists them)."""
    if not access_for(request.user).is_owner:
        raise PermissionDenied("Owner role required.")
    users = User.objects.filter(is_active=True).filter(Q(groups__name__startswith="os-") | Q(os_agent__isnull=False)).distinct().select_related("os_agent")
    return Response([{"id": user.pk, "name": _person_name(user), "is_agent": hasattr(user, "os_agent")} for user in users.order_by("first_name", "username")])


def win_hook(opportunity, user):
    """Called by the win endpoint: opens the project of a won service opportunity."""
    project = services.project_from_won(opportunity, user)
    if project is not None:
        record(user, ChangeRecord.Action.CREATE, "projects", instance=project, object_label=project.name, note=f"From won opportunity #{opportunity.pk}")
    return project

