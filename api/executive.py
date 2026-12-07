"""Executive direction (Phase 4). The owner and read-only users read; the owner writes."""

import re
from datetime import date

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from executive import metrics, services
from executive.models import KPI, Decision, KPIValue
from governance.audit import record
from governance.models import ChangeRecord
from work.engine import TaskStateError

from api.errors import conflict
from api.platform import AuditedViewSet, PlatformPermission

MONTH = re.compile(r"^(\d{4})-(\d{2})$")


def _month(value):
    match = MONTH.match(value or "")
    if not match:
        return None
    try:
        return date(int(match.group(1)), int(match.group(2)), 1)
    except ValueError:
        return None


class KPISerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    objective_title = serializers.CharField(source="objective.title", read_only=True, default=None)

    class Meta:
        model = KPI
        fields = ["id", "key", "name", "description", "metric", "product", "product_name", "objective", "objective_title", "unit", "direction", "target", "active", "position"]

    def validate(self, attrs):
        metric = attrs.get("metric", getattr(self.instance, "metric", ""))
        product = attrs.get("product", getattr(self.instance, "product", None))
        if metric:
            if metric not in metrics.REGISTRY:
                raise serializers.ValidationError({"metric": "Unknown metric."})
            if product is not None and not metrics.REGISTRY[metric].product_scoped:
                raise serializers.ValidationError({"product": "This metric is for the whole company."})
            attrs.setdefault("unit", metrics.REGISTRY[metric].unit)
        return attrs


class ManualValueSerializer(serializers.Serializer):
    period = serializers.RegexField(MONTH.pattern, error_messages={"invalid": "Use YYYY-MM."})
    value = serializers.DecimalField(max_digits=18, decimal_places=4)
    note = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")


class KPIValueSerializer(serializers.ModelSerializer):
    class Meta:
        model = KPIValue
        fields = ["period", "value", "source", "note", "recorded_at"]


@extend_schema(tags=["executive"])
class KPIViewSet(AuditedViewSet):
    serializer_class = KPISerializer
    resource = "kpis"
    queryset = KPI.objects.select_related("product", "objective")

    @extend_schema(request=ManualValueSerializer, responses=KPIValueSerializer(many=True), methods=["GET", "POST"])
    @action(detail=True, methods=["get", "post"])
    def values(self, request, pk=None):
        """The KPI's monthly history; the owner enters a month's value of a manual KPI."""
        kpi = self.get_object()
        if request.method == "POST":
            if kpi.computed:
                return conflict(TaskStateError("A computed KPI takes its values from the data."), "kpi_computed")
            data = ManualValueSerializer(data=request.data)
            data.is_valid(raise_exception=True)
            period = _month(data.validated_data["period"])
            if period is None:
                raise serializers.ValidationError({"period": "Use YYYY-MM."})
            value, _ = KPIValue.objects.update_or_create(
                kpi=kpi, period=period, defaults={"value": data.validated_data["value"], "note": data.validated_data["note"], "source": KPIValue.Source.MANUAL, "recorded_by": request.user},
            )
            record(request.user, ChangeRecord.Action.UPDATE, self.resource, instance=kpi, object_label=kpi.name, after=KPIValueSerializer(value).data, note=f"Value for {period:%Y-%m}")
        return Response(KPIValueSerializer(kpi.values.all()[:36], many=True).data)


class ExecutiveDecisionSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    objective_title = serializers.CharField(source="objective.title", read_only=True, default=None)
    kpi_name = serializers.CharField(source="kpi.name", read_only=True, default=None)
    decided_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Decision
        fields = [
            "id", "title", "context", "decision", "status", "objective", "objective_title", "product", "product_name", "kpi", "kpi_name",
            "review_on", "decided_by_name", "decided_at", "created_at",
        ]
        read_only_fields = ["decision", "status", "decided_at", "created_at"]

    def get_decided_by_name(self, obj) -> str | None:
        return (obj.decided_by.get_full_name() or obj.decided_by.username) if obj.decided_by_id else None


class DecisionTextSerializer(serializers.Serializer):
    text = serializers.CharField(allow_blank=True)


@extend_schema(tags=["executive"], parameters=[OpenApiParameter("status", str)])
class DecisionViewSet(AuditedViewSet):
    serializer_class = ExecutiveDecisionSerializer
    resource = "decisions"
    label_field = "title"

    def get_queryset(self):
        queryset = Decision.objects.select_related("product", "objective", "kpi", "decided_by")
        value = self.request.query_params.get("status", "")
        return queryset.filter(status=value) if value else queryset

    def _move(self, request, change, note):
        decision = self.get_object()
        data = DecisionTextSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        before = self.get_serializer(decision).data
        try:
            change(decision, request.user, data.validated_data["text"])
        except TaskStateError as exc:
            return conflict(exc, "decision_state")
        after = self.get_serializer(decision).data
        record(request.user, ChangeRecord.Action.UPDATE, self.resource, instance=decision, before=before, after=after, product_id=decision.product_id, note=note)
        return Response(after)

    @extend_schema(request=DecisionTextSerializer, responses=ExecutiveDecisionSerializer)
    @action(detail=True, methods=["post"])
    def decide(self, request, pk=None):
        return self._move(request, services.decide, "Decided")

    @extend_schema(request=DecisionTextSerializer, responses=ExecutiveDecisionSerializer)
    @action(detail=True, methods=["post"], url_path="reverse")
    def reverse_decision(self, request, pk=None):
        return self._move(request, services.reverse, "Reversed")


@extend_schema(tags=["executive"], parameters=[OpenApiParameter("month", str, description="YYYY-MM; this month when empty.")], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([PlatformPermission])
def executive_dashboard(request):
    raw = request.query_params.get("month", "")
    month = _month(raw)
    if raw and month is None:
        return Response({"month": ["Use YYYY-MM."]}, status=status.HTTP_400_BAD_REQUEST)
    return Response(services.dashboard(month))


@extend_schema(tags=["executive"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([PlatformPermission])
def metric_registry(request):
    return Response([{"key": metric.key, "label": metric.label, "unit": metric.unit, "product_scoped": metric.product_scoped} for metric in metrics.REGISTRY.values()])


@extend_schema(tags=["executive"], request=None, responses=OpenApiTypes.OBJECT)
@api_view(["POST"])
@permission_classes([PlatformPermission])
def refresh_kpis(request):
    return Response({"stored": services.refresh()})
