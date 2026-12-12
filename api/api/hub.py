"""Integration Hub (owner): integrations with health and activity, the GitHub snapshot and the GitHub webhook."""

import json

from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from procrastinate.exceptions import AlreadyEnqueued
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action, api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from governance.audit import record
from governance.models import ChangeRecord
from hub import catalog, webhooks
from hub.models import Integration, IntegrationActivity, PullRequest, Repository, SecurityAlert
from hub.tasks import refresh

from api.office import OfficeReader
from api.permissions import IsOwner


class IntegrationSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)

    class Meta:
        model = Integration
        fields = [
            "id",
            "name",
            "kind",
            "product",
            "product_name",
            "product_source",
            "scopes",
            "credential_ref",
            "enabled",
            "health",
            "health_detail",
            "last_checked_at",
            "rate_limit_remaining",
            "rate_limit_reset_at",
            "consumption_limit",
            "consumption_unit",
            "consumption_used",
            "consumption_updated_at",
            "notes",
            "created_at",
        ]
        read_only_fields = ["product_source", "health", "health_detail", "last_checked_at", "rate_limit_remaining", "rate_limit_reset_at", "consumption_updated_at", "created_at"]

    def validate(self, attrs):
        if "consumption_used" in attrs:
            attrs["consumption_updated_at"] = timezone.now()
        return attrs

    def validate_kind(self, value):
        if value == Integration.Kind.PRODUCT:
            raise serializers.ValidationError("Product integrations come from the product sources.")
        return value


class ActivitySerializer(serializers.ModelSerializer):
    class Meta:
        model = IntegrationActivity
        fields = ["id", "action", "ok", "detail", "created_at"]
        read_only_fields = fields


@extend_schema(tags=["hub"])
class IntegrationViewSet(viewsets.ModelViewSet):
    serializer_class = IntegrationSerializer
    permission_classes = [IsOwner]
    queryset = Integration.objects.select_related("product")

    def perform_create(self, serializer):
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.CREATE, "integrations", instance=instance, after=serializer.data)

    def perform_update(self, serializer):
        if serializer.instance.kind == Integration.Kind.PRODUCT and "kind" in serializer.validated_data:
            serializer.validated_data.pop("kind")
        before = IntegrationSerializer(serializer.instance).data
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, "integrations", instance=instance, before=before, after=IntegrationSerializer(instance).data)

    def perform_destroy(self, instance):
        before, object_id = IntegrationSerializer(instance).data, instance.pk
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, "integrations", object_id=object_id, object_label=before["name"], before=before)

    @extend_schema(responses=ActivitySerializer(many=True))
    @action(detail=True, methods=["get"])
    def activity(self, request, pk=None):
        return Response(ActivitySerializer(self.get_object().activity.all()[:100], many=True).data)

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=False, methods=["post"])
    def refresh(self, request):
        """Queue a hub refresh: product source health and the GitHub snapshot."""
        try:
            refresh.defer()
        except AlreadyEnqueued:
            pass
        return Response({"queued": True}, status=status.HTTP_202_ACCEPTED)


class PullRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = PullRequest
        fields = ["id", "number", "title", "author", "url", "draft", "base", "opened_at", "updated_at"]
        read_only_fields = fields


class AlertSerializer(serializers.ModelSerializer):
    repository_name = serializers.CharField(source="repository.full_name", read_only=True)
    product = serializers.IntegerField(source="repository.product_id", read_only=True, allow_null=True)

    class Meta:
        model = SecurityAlert
        fields = ["id", "repository", "repository_name", "product", "kind", "number", "severity", "summary", "url", "opened_at"]
        read_only_fields = fields


class RepositorySerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    alert_counts = serializers.SerializerMethodField()

    class Meta:
        model = Repository
        fields = [
            "id",
            "full_name",
            "html_url",
            "default_branch",
            "private",
            "archived",
            "product",
            "product_name",
            "open_pr_count",
            "open_issue_count",
            "ci_status",
            "ci_branch",
            "latest_release",
            "latest_release_at",
            "synced_at",
            "alert_counts",
        ]
        read_only_fields = [field for field in fields if field != "product"]

    def get_alert_counts(self, obj) -> dict:
        counts = {}
        for alert in obj.alerts.all():
            counts[alert.severity] = counts.get(alert.severity, 0) + 1
        return counts


class RepositoryDetailSerializer(RepositorySerializer):
    pull_requests = PullRequestSerializer(many=True, read_only=True)
    alerts = AlertSerializer(many=True, read_only=True)
    dependencies = serializers.SerializerMethodField()

    class Meta(RepositorySerializer.Meta):
        fields = RepositorySerializer.Meta.fields + ["pull_requests", "alerts", "dependencies"]
        read_only_fields = [field for field in fields if field != "product"]

    def get_dependencies(self, obj) -> list[dict]:
        return [{"name": dep.name, "version": dep.version, "dev": dep.dev} for dep in obj.dependencies.all()]


@extend_schema(tags=["hub"], parameters=[OpenApiParameter("product", int)])
class RepositoryViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    """The GitHub snapshot. The owner links each repository to a product."""

    permission_classes = [IsOwner]

    def get_serializer_class(self):
        return RepositoryDetailSerializer if self.action == "retrieve" else RepositorySerializer

    def get_queryset(self):
        repos = Repository.objects.select_related("product").prefetch_related("alerts", "pull_requests", "dependencies")
        product = self.request.query_params.get("product", "")
        if product.isdigit():
            repos = repos.filter(product_id=int(product))
        return repos

    def perform_update(self, serializer):
        before = RepositorySerializer(serializer.instance).data
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, "repositories", instance=instance, before=before, after=RepositorySerializer(instance).data, product_id=instance.product_id)


@extend_schema(
    tags=["hub"],
    parameters=[
        OpenApiParameter("severity", str, enum=SecurityAlert.Severity.values),
        OpenApiParameter("kind", str, enum=SecurityAlert.Kind.values),
        OpenApiParameter("product", int),
    ],
)
class SecurityAlertViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Read by the owner and read-only users (Security module)."""

    serializer_class = AlertSerializer
    permission_classes = [OfficeReader]

    def get_queryset(self):
        alerts = SecurityAlert.objects.select_related("repository")
        if getattr(self, "swagger_fake_view", False):
            return alerts.none()
        params = self.request.query_params
        if params.get("severity") in SecurityAlert.Severity.values:
            alerts = alerts.filter(severity=params["severity"])
        if params.get("kind") in SecurityAlert.Kind.values:
            alerts = alerts.filter(kind=params["kind"])
        if params.get("product", "").isdigit():
            alerts = alerts.filter(repository__product_id=int(params["product"]))
        return alerts


@extend_schema(tags=["hub"], request=OpenApiTypes.OBJECT, responses=OpenApiTypes.OBJECT)
@csrf_exempt
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def github_webhook(request):
    """GitHub App webhook, authenticated by its HMAC signature (GITHUB_WEBHOOK_SECRET)."""
    body = request.body
    if not webhooks.signature_valid(body, request.headers.get("X-Hub-Signature-256", "")):
        return Response({"detail": "Invalid signature."}, status=status.HTTP_401_UNAUTHORIZED)
    try:
        payload = json.loads(body)
    except ValueError:
        return Response({"detail": "Invalid JSON."}, status=status.HTTP_400_BAD_REQUEST)
    return Response(webhooks.handle(request.headers.get("X-GitHub-Event", ""), payload))




@extend_schema(tags=["hub"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([OfficeReader])
def integrations_catalog(request):
    """Every integration with its scopes, health, rate and consumption limits, and its credential's rotation."""
    return Response(catalog.catalog())
