"""The change log, read by the owner: who changed what, with the before and after of each field."""

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, viewsets

from governance.models import ChangeRecord

from .permissions import IsOwner

MAX_RESULTS = 500


class ChangeRecordSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)

    class Meta:
        model = ChangeRecord
        fields = [
            "id",
            "created_at",
            "actor",
            "actor_label",
            "actor_kind",
            "action",
            "object_type",
            "object_id",
            "object_label",
            "product",
            "product_name",
            "changes",
            "approval",
            "note",
        ]
        read_only_fields = fields


@extend_schema(
    tags=["audit"],
    parameters=[
        OpenApiParameter("action", str),
        OpenApiParameter("object_type", str),
        OpenApiParameter("product", int),
        OpenApiParameter("actor", int),
        OpenApiParameter("actor_kind", str, enum=["human", "agent"]),
        OpenApiParameter("limit", int, description=f"Newest first, at most {MAX_RESULTS}."),
    ],
)
class ChangeRecordViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = ChangeRecordSerializer
    permission_classes = [IsOwner]

    def get_queryset(self):
        records = ChangeRecord.objects.select_related("product")
        params = self.request.query_params
        if params.get("action") in ChangeRecord.Action.values:
            records = records.filter(action=params["action"])
        if params.get("object_type"):
            records = records.filter(object_type=params["object_type"])
        if params.get("actor_kind") in ("human", "agent"):
            records = records.filter(actor_kind=params["actor_kind"])
        for field in ("product", "actor"):
            if (params.get(field) or "").isdigit():
                records = records.filter(**{f"{field}_id": int(params[field])})
        if self.action != "list":
            return records
        limit = params.get("limit") or ""
        return records[: min(int(limit), MAX_RESULTS) if limit.isdigit() and int(limit) > 0 else 100]
