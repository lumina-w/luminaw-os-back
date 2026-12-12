"""Product management (Phase 4). People with the catalog section read the products they are assigned; the owner
writes the roadmap."""

from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from engineering.models import Release
from governance.access import access_for
from governance.audit import record
from governance.models import ChangeRecord
from governance.roles import OSRole
from os_ui.models import Product
from product_intel import services
from product_intel.models import RoadmapItem

from api.permissions import IsVerifiedOSUser

SAFE = ("GET", "HEAD", "OPTIONS")
QUARTER = r"^\d{4}-Q[1-4]$"


class ProductReader(IsVerifiedOSUser):
    """Owner and read-only users see every product, others need the catalog section; only the owner writes."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        access = access_for(request.user)
        if request.method not in SAFE:
            return access.is_owner
        return access.is_owner or access.role == OSRole.READ_ONLY or access.can_see("catalog")


def _products(request):
    return access_for(request.user).scope(Product.objects.all())


class RoadmapItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    objective_title = serializers.CharField(source="objective.title", read_only=True, default=None)
    release_tag = serializers.CharField(source="release.tag", read_only=True, default=None)
    target_quarter = serializers.RegexField(QUARTER, required=False, allow_blank=True, error_messages={"invalid": "Use YYYY-Qn, for example 2027-Q1."})

    class Meta:
        model = RoadmapItem
        fields = [
            "id", "product", "product_name", "title", "description", "status", "horizon", "target_quarter", "feature_key", "objective",
            "objective_title", "release", "release_tag", "position", "created_at", "released_at",
        ]
        read_only_fields = ["release", "created_at", "released_at"]

    def validate_status(self, value):
        if value == RoadmapItem.Status.RELEASED:
            raise serializers.ValidationError("Use the release action, which records the release that shipped it.")
        return value


class ReleaseItemSerializer(serializers.Serializer):
    release = serializers.PrimaryKeyRelatedField(queryset=Release.objects.all(), required=False, allow_null=True)


@extend_schema(tags=["products"], parameters=[OpenApiParameter("product", int), OpenApiParameter("status", str)])
class RoadmapItemViewSet(viewsets.ModelViewSet):
    serializer_class = RoadmapItemSerializer
    queryset = RoadmapItem.objects.all()
    permission_classes = [ProductReader]
    resource = "roadmap"

    def get_queryset(self):
        queryset = RoadmapItem.objects.filter(product__in=_products(self.request)).select_related("product", "objective", "release")
        params = self.request.query_params
        if params.get("product", "").isdigit():
            queryset = queryset.filter(product_id=int(params["product"]))
        if params.get("status"):
            queryset = queryset.filter(status=params["status"])
        return queryset

    def perform_create(self, serializer):
        item = serializer.save(created_by=self.request.user)
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=item, object_label=item.title, after=serializer.data, product_id=item.product_id)

    def perform_update(self, serializer):
        before = self.get_serializer(serializer.instance).data
        item = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, self.resource, instance=item, object_label=item.title, before=before, after=self.get_serializer(item).data, product_id=item.product_id)

    def perform_destroy(self, instance):
        before, pk, product_id, title = self.get_serializer(instance).data, instance.pk, instance.product_id, instance.title
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, self.resource, object_id=pk, object_label=title, before=before, product_id=product_id)

    @extend_schema(request=ReleaseItemSerializer, responses=RoadmapItemSerializer)
    @action(detail=True, methods=["post"])
    def release(self, request, pk=None):
        """Mark the item released, optionally with the release (of the product's repositories) that shipped it."""
        item = self.get_object()
        data = ReleaseItemSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        release = data.validated_data.get("release")
        if release is not None and release.repository.product_id != item.product_id:
            raise serializers.ValidationError({"release": "A release of this product's repositories."})
        before = self.get_serializer(item).data
        services.mark_released(item, release)
        after = self.get_serializer(item).data
        record(request.user, ChangeRecord.Action.UPDATE, self.resource, instance=item, object_label=item.title, before=before, after=after, product_id=item.product_id, note="Released")
        return Response(after)


@extend_schema(tags=["products"], responses=OpenApiTypes.OBJECT, operation_id="product_intel_detail")
@api_view(["GET"])
@permission_classes([ProductReader])
def product_intelligence(request, product_id):
    """One product: plans, features, roadmap, versions per environment, users, adoption, retention and the trend."""
    product = get_object_or_404(_products(request), pk=product_id)
    return Response(services.product_intelligence(product))


@extend_schema(tags=["products"], responses=OpenApiTypes.OBJECT, operation_id="product_intel_portfolio")
@api_view(["GET"])
@permission_classes([ProductReader])
def product_portfolio(request):
    """Every product in scope with its headline numbers."""
    rows = []
    for product in _products(request):
        intel = services.product_intelligence(product)
        rows.append({key: intel[key] for key in ("product", "name", "source", "plans", "features", "roadmap", "users", "accounts")})
    return Response(rows)
