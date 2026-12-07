"""Shared access rules of marketing and support (phase 5): commercial readers read, scoped to their products;
the owner and salespeople write; approvals, publishing and the policies stay with the owner."""

from rest_framework import serializers, viewsets
from rest_framework.exceptions import PermissionDenied

from governance.access import access_for
from governance.audit import record
from governance.models import ChangeRecord
from governance.roles import OSRole

from api.commercial import CommercialPermission, OwnerWritesPermission

__all__ = ["CommercialPermission", "OwnerWritesPermission", "GrowthViewSet", "require_owner", "scoped", "user_name"]


def scoped(request, queryset, field="product_id"):
    access = access_for(request.user)
    if access.is_owner or access.role == OSRole.READ_ONLY:
        return queryset
    return access.scope(queryset, field, include_unassigned=True)


def require_owner(request):
    if not access_for(request.user).is_owner:
        raise PermissionDenied("Only the owner can do this.")


def user_name(user):
    return (user.get_full_name() or user.get_username()) if user else None


class GrowthViewSet(viewsets.ModelViewSet):
    """Product-scoped CRUD with every write in the change log."""

    permission_classes = [CommercialPermission]
    resource = ""
    label_field = "name"
    product_field = "product_id"

    def filter_queryset(self, queryset):
        queryset = super().filter_queryset(queryset)
        product = self.request.query_params.get("product", "")
        return queryset.filter(**{self.product_field: int(product)}) if product.isdigit() else queryset

    def scope(self, queryset):
        return scoped(self.request, queryset, self.product_field)

    def _check_product(self, serializer):
        product = serializer.validated_data.get("product")
        if product is not None and not access_for(self.request.user).allows_product(product.pk):
            raise serializers.ValidationError({"product": "That product is not in your scope."})

    def perform_create(self, serializer):
        self._check_product(serializer)
        fields = {field.name for field in serializer.Meta.model._meta.fields}
        instance = serializer.save(**({"created_by": self.request.user} if "created_by" in fields else {}))
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=instance, after=serializer.data, product_id=getattr(instance, "product_id", None))

    def perform_update(self, serializer):
        self._check_product(serializer)
        before = self.get_serializer(serializer.instance).data
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, self.resource, instance=instance, before=before, after=self.get_serializer(instance).data, product_id=getattr(instance, "product_id", None))

    def perform_destroy(self, instance):
        before, object_id, product_id = self.get_serializer(instance).data, instance.pk, getattr(instance, "product_id", None)
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, self.resource, object_id=object_id, object_label=str(before.get(self.label_field, ""))[:200], before=before, product_id=product_id)

    def audit(self, instance, note, before=None):
        record(self.request.user, ChangeRecord.Action.UPDATE, self.resource, instance=instance, before=before, after=self.get_serializer(instance).data if before is not None else None, product_id=getattr(instance, "product_id", None), note=note)
