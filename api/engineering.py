"""Engineering (stage 3.1). The owner writes; the owner and read-only users read."""

from django.db import transaction
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from engineering import services
from engineering.models import ArchitectureProposal, Deployment, Release, StandardsResult, StandardsRule, TechDebt
from governance.audit import record
from governance.models import ChangeRecord
from hub.github import GitHubError
from work.engine import TaskStateError, spawn
from work.models import Department

from api.agent_tasks import run_or_queue
from api.errors import conflict, github_failed
from api.platform import AuditedViewSet, PlatformPermission

REPOSITORY = OpenApiParameter("repository", int)


def _by_repository(request, queryset):
    value = request.query_params.get("repository", "")
    return queryset.filter(repository_id=int(value)) if value.isdigit() else queryset


class ReleaseSerializer(serializers.ModelSerializer):
    repository_name = serializers.CharField(source="repository.full_name", read_only=True)

    class Meta:
        model = Release
        fields = ["id", "repository", "repository_name", "tag", "name", "url", "prerelease", "notes", "published_at"]


class DeploymentSerializer(serializers.ModelSerializer):
    repository_name = serializers.CharField(source="repository.full_name", read_only=True)

    class Meta:
        model = Deployment
        fields = ["id", "repository", "repository_name", "environment", "ref", "sha", "creator", "status", "url", "created_at", "updated_at"]


@extend_schema(tags=["engineering"], parameters=[REPOSITORY])
class ReleaseViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ReleaseSerializer
    permission_classes = [PlatformPermission]

    def get_queryset(self):
        return _by_repository(self.request, Release.objects.select_related("repository"))[:500]


@extend_schema(tags=["engineering"], parameters=[REPOSITORY, OpenApiParameter("environment", str)])
class DeploymentViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = DeploymentSerializer
    permission_classes = [PlatformPermission]

    def get_queryset(self):
        queryset = _by_repository(self.request, Deployment.objects.select_related("repository"))
        environment = self.request.query_params.get("environment", "")
        return (queryset.filter(environment=environment) if environment else queryset)[:500]


class TechDebtSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    repository_name = serializers.CharField(source="repository.full_name", read_only=True, default=None)
    task_status = serializers.CharField(source="task.status", read_only=True, default=None)

    class Meta:
        model = TechDebt
        fields = ["id", "product", "product_name", "repository", "repository_name", "title", "description", "impact", "effort", "status", "task", "task_status", "created_at", "resolved_at"]
        read_only_fields = ["status", "task", "created_at", "resolved_at"]


@extend_schema(tags=["engineering"], parameters=[REPOSITORY, OpenApiParameter("product", int)])
class TechDebtViewSet(AuditedViewSet):
    serializer_class = TechDebtSerializer
    resource = "tech_debt"
    label_field = "title"

    def get_queryset(self):
        return _by_repository(self.request, self.filter_product(TechDebt.objects.select_related("product", "repository", "task")))

    def _move(self, request, change, note):
        item = self.get_object()
        before = self.get_serializer(item).data
        try:
            change(item)
        except TaskStateError as exc:
            return conflict(exc, "debt_state")
        after = self.get_serializer(item).data
        record(request.user, ChangeRecord.Action.UPDATE, self.resource, instance=item, before=before, after=after, product_id=item.product_id, note=note)
        return Response(after)

    @extend_schema(request=None, responses=TechDebtSerializer)
    @action(detail=True, methods=["post"])
    def plan(self, request, pk=None):
        return self._move(request, lambda item: services.plan_debt(item, request.user), "Planned as an engineering task")

    @extend_schema(request=None, responses=TechDebtSerializer)
    @action(detail=True, methods=["post"])
    def resolve(self, request, pk=None):
        return self._move(request, lambda item: services.close_debt(item, TechDebt.Status.RESOLVED), "Resolved")

    @extend_schema(request=None, responses=TechDebtSerializer)
    @action(detail=True, methods=["post"], url_path="wont-fix")
    def wont_fix(self, request, pk=None):
        return self._move(request, lambda item: services.close_debt(item, TechDebt.Status.WONT_FIX), "Will not fix")


class StandardsRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = StandardsRule
        fields = ["id", "name", "kind", "path", "reference_repository", "package", "repositories", "active"]

    def validate(self, attrs):
        merged = {field: attrs.get(field, getattr(self.instance, field, "")) for field in ("kind", "path", "reference_repository", "package")}
        if merged["kind"] in (StandardsRule.Kind.FILE, StandardsRule.Kind.SAME_AS) and not merged["path"]:
            raise serializers.ValidationError({"path": "A file rule needs a path."})
        if merged["kind"] == StandardsRule.Kind.SAME_AS and "/" not in (merged["reference_repository"] or ""):
            raise serializers.ValidationError({"reference_repository": "Use owner/name."})
        if merged["kind"] == StandardsRule.Kind.PACKAGE and not merged["package"]:
            raise serializers.ValidationError({"package": "A package rule needs a package."})
        repositories = attrs.get("repositories")
        if repositories is not None and (not isinstance(repositories, list) or not all(isinstance(item, str) and "/" in item for item in repositories)):
            raise serializers.ValidationError({"repositories": "A list of owner/name."})
        return attrs


@extend_schema(tags=["engineering"])
class StandardsRuleViewSet(AuditedViewSet):
    serializer_class = StandardsRuleSerializer
    resource = "standards_rules"
    queryset = StandardsRule.objects.all()

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=False, methods=["post"])
    def check(self, request):
        try:
            checked = services.check_standards()
        except GitHubError as exc:
            return github_failed(exc)
        return Response({"checked": checked})


class StandardsResultSerializer(serializers.ModelSerializer):
    repository_name = serializers.CharField(source="repository.full_name", read_only=True)
    rule_name = serializers.CharField(source="rule.name", read_only=True)

    class Meta:
        model = StandardsResult
        fields = ["id", "repository", "repository_name", "rule", "rule_name", "passed", "detail", "checked_at"]


@extend_schema(tags=["engineering"], parameters=[REPOSITORY])
class StandardsResultViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = StandardsResultSerializer
    permission_classes = [PlatformPermission]

    def get_queryset(self):
        return _by_repository(self.request, StandardsResult.objects.filter(rule__active=True).select_related("repository", "rule"))


class ArchitectureProposalSerializer(serializers.ModelSerializer):
    objective_title = serializers.CharField(source="objective.title", read_only=True, default=None)
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    decided_by_name = serializers.SerializerMethodField()
    adr = serializers.SerializerMethodField()

    class Meta:
        model = ArchitectureProposal
        fields = [
            "id", "objective", "objective_title", "product", "product_name", "title", "request", "context", "proposal", "decision",
            "alternatives", "consequences", "status", "adr_number", "adr", "written_by_agent", "decided_by_name", "decided_at", "created_at",
        ]
        read_only_fields = ["status", "adr_number", "written_by_agent", "decided_at", "created_at"]

    def get_decided_by_name(self, obj) -> str | None:
        return (obj.decided_by.get_full_name() or obj.decided_by.username) if obj.decided_by_id else None

    def get_adr(self, obj) -> str:
        return obj.adr_markdown() if obj.status != ArchitectureProposal.Status.REQUESTED else ""

    def validate_alternatives(self, value):
        if not isinstance(value, list) or not all(isinstance(item, str) for item in value):
            raise serializers.ValidationError("A list of text.")
        return value


@extend_schema(tags=["engineering"])
class ArchitectureProposalViewSet(AuditedViewSet):
    serializer_class = ArchitectureProposalSerializer
    resource = "architecture_proposals"
    label_field = "title"
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return ArchitectureProposal.objects.select_related("objective", "product", "decided_by")

    def perform_update(self, serializer):
        if serializer.instance.status != ArchitectureProposal.Status.DRAFT:
            raise serializers.ValidationError("Only a draft can be edited.")
        super().perform_update(serializer)

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["post"])
    def draft(self, request, pk=None):
        """The architecture agent writes (or rewrites) the proposal. Queued on PostgreSQL; inline locally."""
        item = self.get_object()
        if item.status not in (ArchitectureProposal.Status.REQUESTED, ArchitectureProposal.Status.DRAFT):
            return conflict(TaskStateError("A decided proposal cannot be redrafted."), "proposal_state")
        with transaction.atomic():
            task = spawn(
                title=f"Architecture: {item.title}"[:200], department=Department.ENGINEERING, product=item.product, objective=item.objective,
                action="agents.architecture_proposal", params={"proposal": item.pk}, created_by=request.user, max_attempts=1,
            )
        record(request.user, ChangeRecord.Action.CREATE, "tasks", instance=task, object_label=task.title, product_id=task.product_id, note="Asked the architecture agent for a proposal")
        return run_or_queue(task, proposal=item.pk)

    def _decide(self, request, accept):
        item = self.get_object()
        before = self.get_serializer(item).data
        try:
            services.decide_proposal(item, request.user, accept)
        except TaskStateError as exc:
            return conflict(exc, "proposal_state")
        after = self.get_serializer(item).data
        record(request.user, ChangeRecord.Action.UPDATE, self.resource, instance=item, before=before, after=after, product_id=item.product_id, note="Accepted" if accept else "Rejected")
        return Response(after)

    @extend_schema(request=None, responses=ArchitectureProposalSerializer)
    @action(detail=True, methods=["post"])
    def accept(self, request, pk=None):
        return self._decide(request, True)

    @extend_schema(request=None, responses=ArchitectureProposalSerializer)
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        return self._decide(request, False)


@extend_schema(tags=["engineering"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([PlatformPermission])
def engineering_history(request):
    return Response(services.overview())
