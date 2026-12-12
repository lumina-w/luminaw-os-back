"""Design and UX (stage 3.4). The owner writes and approves; the owner and read-only users read."""

from django.db import transaction
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from design.models import BrandAsset, DesignRelease, DesignReview, TokenChange
from governance.audit import record
from governance.models import ChangeRecord
from hub.models import Dependency
from infra.checks import behind
from infra.models import DesignSystem
from work.engine import TaskStateError, spawn
from work.models import Department

from api.agent_tasks import run_or_queue
from api.errors import conflict
from api.platform import AuditedViewSet, PlatformPermission

SYSTEM = OpenApiParameter("design_system", int)


def _by_system(request, queryset):
    value = request.query_params.get("design_system", "")
    return queryset.filter(design_system_id=int(value)) if value.isdigit() else queryset


class DesignReleaseSerializer(serializers.ModelSerializer):
    design_system_name = serializers.CharField(source="design_system.name", read_only=True)

    class Meta:
        model = DesignRelease
        fields = ["id", "design_system", "design_system_name", "version", "url", "notes", "released_at"]


@extend_schema(tags=["design"], parameters=[SYSTEM])
class DesignReleaseViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = DesignReleaseSerializer
    permission_classes = [PlatformPermission]

    def get_queryset(self):
        return _by_system(self.request, DesignRelease.objects.select_related("design_system"))


class TokenChangeSerializer(serializers.ModelSerializer):
    design_system_name = serializers.CharField(source="design_system.name", read_only=True)
    release_version = serializers.CharField(source="release.version", read_only=True, default=None)

    class Meta:
        model = TokenChange
        fields = ["id", "design_system", "design_system_name", "release", "release_version", "token", "kind", "before", "after", "note", "breaking", "created_at"]
        read_only_fields = ["created_at"]

    def validate(self, attrs):
        system = attrs.get("design_system", getattr(self.instance, "design_system", None))
        release = attrs.get("release", getattr(self.instance, "release", None))
        if release is not None and release.design_system_id != getattr(system, "pk", None):
            raise serializers.ValidationError({"release": "A release of the same design system."})
        return attrs


@extend_schema(tags=["design"], parameters=[SYSTEM])
class TokenChangeViewSet(AuditedViewSet):
    serializer_class = TokenChangeSerializer
    resource = "token_changes"
    label_field = "token"

    def get_queryset(self):
        return _by_system(self.request, TokenChange.objects.select_related("design_system", "release"))


class DesignReviewSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    objective_title = serializers.CharField(source="objective.title", read_only=True, default=None)
    approved_by_name = serializers.SerializerMethodField()

    class Meta:
        model = DesignReview
        fields = [
            "id", "product", "product_name", "objective", "objective_title", "kind", "title", "request", "url", "status", "summary",
            "findings", "requirements", "written_by_agent", "approved_by_name", "approved_at", "created_at",
        ]
        read_only_fields = ["status", "written_by_agent", "approved_at", "created_at"]

    def get_approved_by_name(self, obj) -> str | None:
        return (obj.approved_by.get_full_name() or obj.approved_by.username) if obj.approved_by_id else None

    def validate_findings(self, value):
        if not isinstance(value, list) or not all(isinstance(item, dict) and item.get("title") for item in value):
            raise serializers.ValidationError("A list of findings with a title.")
        return value

    def validate_requirements(self, value):
        if not isinstance(value, list) or not all(isinstance(item, dict) and item.get("title") for item in value):
            raise serializers.ValidationError("A list of requirements with a title.")
        return value


@extend_schema(tags=["design"], parameters=[OpenApiParameter("product", int), OpenApiParameter("kind", str)])
class DesignReviewViewSet(AuditedViewSet):
    serializer_class = DesignReviewSerializer
    resource = "design_reviews"
    label_field = "title"
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        queryset = self.filter_product(DesignReview.objects.select_related("product", "objective", "approved_by"))
        kind = self.request.query_params.get("kind", "")
        return queryset.filter(kind=kind) if kind else queryset

    def perform_update(self, serializer):
        if serializer.instance.status == DesignReview.Status.APPROVED:
            raise serializers.ValidationError("An approved review is final.")
        super().perform_update(serializer)

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["post"])
    def draft(self, request, pk=None):
        """The design agent writes the review or the requirements. Queued on PostgreSQL; inline locally."""
        review = self.get_object()
        if review.status == DesignReview.Status.APPROVED:
            return conflict(TaskStateError("An approved review is final."), "review_state")
        with transaction.atomic():
            task = spawn(
                title=f"Design: {review.title}"[:200], department=Department.DESIGN, product=review.product, objective=review.objective,
                action="agents.design_review", params={"review": review.pk}, created_by=request.user, max_attempts=1,
            )
        record(request.user, ChangeRecord.Action.CREATE, "tasks", instance=task, object_label=task.title, product_id=task.product_id, note="Asked the design agent")
        return run_or_queue(task, review=review.pk)

    @extend_schema(request=None, responses=DesignReviewSerializer)
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        review = self.get_object()
        if review.status != DesignReview.Status.DRAFT:
            return conflict(TaskStateError("Only a draft review can be approved."), "review_state")
        before = self.get_serializer(review).data
        review.status, review.approved_by, review.approved_at = DesignReview.Status.APPROVED, request.user, timezone.now()
        review.save(update_fields=["status", "approved_by", "approved_at"])
        after = self.get_serializer(review).data
        record(request.user, ChangeRecord.Action.UPDATE, self.resource, instance=review, before=before, after=after, product_id=review.product_id, note="Approved")
        return Response(after)


class BrandAssetSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)

    class Meta:
        model = BrandAsset
        fields = ["id", "product", "product_name", "kind", "name", "url", "version", "notes", "updated_at"]
        read_only_fields = ["updated_at"]


@extend_schema(tags=["design"], parameters=[OpenApiParameter("product", int)])
class BrandAssetViewSet(AuditedViewSet):
    serializer_class = BrandAssetSerializer
    resource = "brand_assets"

    def get_queryset(self):
        return self.filter_product(BrandAsset.objects.select_related("product"))


@extend_schema(tags=["design"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([PlatformPermission])
def design_catalog(request):
    """Per design system: its latest version, recent releases, token changes and the repositories that consume it."""
    rows = []
    for system in DesignSystem.objects.all():
        consumers = [
            {"repository": dependency.repository.full_name, "product": dependency.repository.product.name if dependency.repository.product_id else None, "version": dependency.version, "behind": behind(dependency.version, system.latest_version) if system.latest_version else False}
            for dependency in Dependency.objects.filter(name=system.package, repository__archived=False).select_related("repository__product")
        ]
        rows.append(
            {
                "id": system.pk, "name": system.name, "kind": system.kind, "package": system.package, "docs_url": system.docs_url,
                "latest_version": system.latest_version, "released_at": system.released_at,
                "releases": DesignReleaseSerializer(system.releases.all()[:10], many=True).data,
                "token_changes": TokenChange.objects.filter(design_system=system).count(),
                "breaking_changes": TokenChange.objects.filter(design_system=system, breaking=True).count(),
                "consumers": consumers,
            }
        )
    return Response(rows)
