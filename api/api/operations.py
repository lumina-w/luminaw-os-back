"""Infrastructure and DevOps (stage 3.2). The owner writes and approves deploys; the owner and read-only users read."""

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from governance.audit import record
from governance.models import ChangeRecord
from infra import devops, operations
from infra.models import DeployRequest, DeployWorkflow, ObservabilityLink, RestoreDrill
from work.engine import TaskStateError

from api.agent_tasks import run_or_queue
from api.errors import conflict
from api.platform import AuditedViewSet, PlatformPermission


def _name(user):
    return (user.get_full_name() or user.username) if user else None


class RestoreDrillSerializer(serializers.ModelSerializer):
    resource_name = serializers.CharField(source="resource.name", read_only=True)
    performed_by_name = serializers.SerializerMethodField()

    class Meta:
        model = RestoreDrill
        fields = ["id", "resource", "resource_name", "performed_at", "outcome", "duration_minutes", "evidence_url", "notes", "performed_by_name"]

    def get_performed_by_name(self, obj) -> str | None:
        return _name(obj.performed_by)


@extend_schema(tags=["platform"], parameters=[OpenApiParameter("resource", int)])
class RestoreDrillViewSet(AuditedViewSet):
    serializer_class = RestoreDrillSerializer
    resource = "restore_drills"
    label_field = "resource_name"
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        queryset = RestoreDrill.objects.select_related("resource", "performed_by")
        value = self.request.query_params.get("resource", "")
        return queryset.filter(resource_id=int(value)) if value.isdigit() else queryset

    def perform_create(self, serializer):
        instance = serializer.save(performed_by=self.request.user)
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=instance, after=serializer.data, product_id=instance.resource.product_id)


class ObservabilityLinkSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    resource_name = serializers.CharField(source="resource.name", read_only=True, default=None)

    class Meta:
        model = ObservabilityLink
        fields = ["id", "product", "product_name", "resource", "resource_name", "kind", "label", "url"]


@extend_schema(tags=["platform"], parameters=[OpenApiParameter("product", int)])
class ObservabilityLinkViewSet(AuditedViewSet):
    serializer_class = ObservabilityLinkSerializer
    resource = "observability_links"
    label_field = "label"

    def get_queryset(self):
        return self.filter_product(ObservabilityLink.objects.select_related("product", "resource"))


class DeployWorkflowSerializer(serializers.ModelSerializer):
    repository_name = serializers.CharField(source="repository.full_name", read_only=True)

    class Meta:
        model = DeployWorkflow
        fields = ["id", "repository", "repository_name", "name", "workflow_file", "kind", "environment", "default_ref", "inputs", "active"]

    def validate_workflow_file(self, value):
        if "/" in value or not value.endswith((".yml", ".yaml")):
            raise serializers.ValidationError("The file name under .github/workflows, for example cd.yml.")
        return value

    def validate_inputs(self, value):
        if not isinstance(value, dict) or not all(isinstance(key, str) and isinstance(item, str) for key, item in value.items()):
            raise serializers.ValidationError("An object of text inputs.")
        return value


@extend_schema(tags=["platform"])
class DeployWorkflowViewSet(AuditedViewSet):
    serializer_class = DeployWorkflowSerializer
    resource = "deploy_workflows"
    queryset = DeployWorkflow.objects.select_related("repository")


class DeployRequestSerializer(serializers.ModelSerializer):
    workflow_name = serializers.CharField(source="workflow.name", read_only=True)
    repository_name = serializers.CharField(source="workflow.repository.full_name", read_only=True)
    environment = serializers.CharField(source="workflow.environment", read_only=True)
    kind = serializers.CharField(source="workflow.kind", read_only=True)
    requested_by_name = serializers.SerializerMethodField()
    approved_by_name = serializers.SerializerMethodField()
    ref = serializers.CharField(max_length=100, required=False, allow_blank=True)

    class Meta:
        model = DeployRequest
        fields = [
            "id", "workflow", "workflow_name", "repository_name", "environment", "kind", "ref", "reason", "status",
            "requested_by_name", "approved_by_name", "approved_at", "task", "dispatched_at", "error", "created_at",
        ]
        read_only_fields = ["status", "approved_at", "task", "dispatched_at", "error", "created_at"]

    def get_requested_by_name(self, obj) -> str | None:
        return _name(obj.requested_by)

    def get_approved_by_name(self, obj) -> str | None:
        return _name(obj.approved_by)


@extend_schema(tags=["platform"])
class DeployRequestViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    """Production waits for the owner's approval; other environments run once the owner asks for them."""

    serializer_class = DeployRequestSerializer
    permission_classes = [PlatformPermission]

    def get_queryset(self):
        return DeployRequest.objects.select_related("workflow__repository", "requested_by", "approved_by")

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            item = devops.request_deploy(data["workflow"], request.user, ref=data.get("ref", ""), reason=data.get("reason", ""))
        except TaskStateError as exc:
            return conflict(exc, "deploy_state")
        body = self.get_serializer(item).data
        record(request.user, ChangeRecord.Action.CREATE, "deploy_requests", instance=item, object_label=body["workflow_name"], after=body, product_id=item.workflow.repository.product_id)
        if item.status == DeployRequest.Status.APPROVED:
            return self._dispatch(item)
        return Response(body, status=status.HTTP_201_CREATED)

    def _dispatch(self, item):
        answer = run_or_queue(item.task, request=item.pk)
        item.refresh_from_db()
        answer.data["deploy"] = self.get_serializer(item).data
        return answer

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        """The owner's specific approval; the DevOps agent then runs the workflow."""
        item = self.get_object()
        try:
            devops.approve(item, request.user)
        except TaskStateError as exc:
            return conflict(exc, "deploy_state")
        record(request.user, ChangeRecord.Action.UPDATE, "deploy_requests", instance=item, object_label=item.workflow.name, product_id=item.workflow.repository.product_id, note="Approved")
        return self._dispatch(item)

    @extend_schema(request=None, responses=DeployRequestSerializer)
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        item = self.get_object()
        try:
            devops.reject(item, request.user)
        except TaskStateError as exc:
            return conflict(exc, "deploy_state")
        record(request.user, ChangeRecord.Action.UPDATE, "deploy_requests", instance=item, object_label=item.workflow.name, product_id=item.workflow.repository.product_id, note="Rejected")
        return Response(self.get_serializer(item).data)


@extend_schema(tags=["platform"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([PlatformPermission])
def availability(request):
    """Per resource: uptime over a day, a week and a month, response times and backup state."""
    return Response(operations.overview())
