"""The change log, read by the owner: who changed what, with the before and after of each field."""

import csv
import json
from datetime import date, datetime, time

from django.http import StreamingHttpResponse
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action

from governance.audit import record
from governance.models import ChangeRecord

from api.permissions import IsOwner

MAX_RESULTS = 500
MAX_EXPORT = 100_000
EXPORT_FIELDS = ["created_at", "actor_label", "actor_kind", "action", "object_type", "object_id", "object_label", "product", "note", "changes"]


class _Echo:
    def write(self, value):
        return value


def _cell(value):
    """Spreadsheet-safe text: a leading formula character is neutralised (CSV injection)."""
    text = "" if value is None else str(value)
    return "'" + text if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


def _day(value):
    try:
        return date.fromisoformat(value) if value else None
    except ValueError:
        return None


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
        if self.action == "export":
            return records
        if self.action != "list":
            return records
        limit = params.get("limit") or ""
        return records[: min(int(limit), MAX_RESULTS) if limit.isdigit() and int(limit) > 0 else 100]

    @extend_schema(
        parameters=[OpenApiParameter("from", str, description="YYYY-MM-DD, inclusive."), OpenApiParameter("to", str, description="YYYY-MM-DD, inclusive.")],
        responses={(200, "text/csv"): OpenApiTypes.STR},
    )
    @action(detail=False, methods=["get"])
    def export(self, request):
        """The filtered change log as CSV, oldest first. The export itself is recorded."""
        records = self.get_queryset().order_by("created_at", "pk")
        start, end = _day(request.query_params.get("from")), _day(request.query_params.get("to"))
        zone = timezone.get_current_timezone()
        if start:
            records = records.filter(created_at__gte=datetime.combine(start, time.min, tzinfo=zone))
        if end:
            records = records.filter(created_at__lte=datetime.combine(end, time.max, tzinfo=zone))
        records = records[:MAX_EXPORT]
        record(request.user, ChangeRecord.Action.EXPORT, "audit", object_label="Audit export", note=f"from {start or '-'} to {end or '-'}")
        writer = csv.writer(_Echo())

        def rows():
            yield writer.writerow(EXPORT_FIELDS)
            for item in records.iterator():
                yield writer.writerow(
                    [_cell(value) for value in (item.created_at.isoformat(), item.actor_label, item.actor_kind, item.action, item.object_type, item.object_id, item.object_label, item.product.name if item.product_id else "", item.note, json.dumps(item.changes, ensure_ascii=False, default=str))]
                )

        response = StreamingHttpResponse(rows(), content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="audit-{timezone.localdate():%Y%m%d}.csv"'
        return response
