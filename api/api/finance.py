"""Complete finance (stage 2.3). The owner and read-only users read everything; the owner writes. Anyone else
may request an expense and sees their own requests. No money moves without the owner's approval."""

import logging
from datetime import date

from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from finance import actions as finance_actions
from finance import services
from finance.models import ExchangeRate, Expense, FinanceReport, Invoice
from governance.access import access_for
from governance.audit import record
from governance.models import ChangeRecord
from governance.roles import OSRole
from work.engine import TaskStateError

from api.errors import conflict
from api.office import OfficeReader
from api.permissions import IsOwner, IsVerifiedOSUser

logger = logging.getLogger(__name__)
SAFE = ("GET", "HEAD", "OPTIONS")
MONTH = OpenApiParameter("month", str, description="YYYY-MM; the current month when empty.")


def _month(request):
    value = request.query_params.get("month", "")
    try:
        year, month = value.split("-")
        return date(int(year), int(month), 1)
    except ValueError:
        return None


class FinancePermission(OfficeReader):
    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        return request.method in SAFE or access_for(request.user).is_owner


class _Audited(viewsets.ModelViewSet):
    permission_classes = [FinancePermission]
    resource = ""

    def perform_create(self, serializer):
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=instance, object_label=str(instance)[:200], after=serializer.data)

    def perform_update(self, serializer):
        before = self.get_serializer(serializer.instance).data
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, self.resource, instance=instance, object_label=str(instance)[:200], before=before, after=self.get_serializer(instance).data)

    def perform_destroy(self, instance):
        before, pk, label = self.get_serializer(instance).data, instance.pk, str(instance)[:200]
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, self.resource, object_id=pk, object_label=label, before=before)


class ExchangeRateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ExchangeRate
        fields = ["id", "date", "currency", "cop_per_unit", "source"]
        read_only_fields = ["source"]

    def validate_currency(self, value):
        value = value.upper()
        if value == "COP" or len(value) != 3:
            raise serializers.ValidationError("A three-letter currency other than COP.")
        return value

    def validate_cop_per_unit(self, value):
        if value <= 0:
            raise serializers.ValidationError("Must be positive.")
        return value


@extend_schema(tags=["finance"], parameters=[OpenApiParameter("currency", str)])
class ExchangeRateViewSet(_Audited):
    serializer_class = ExchangeRateSerializer
    resource = "exchange-rates"

    def get_queryset(self):
        rates = ExchangeRate.objects.all()
        currency = self.request.query_params.get("currency", "").upper()
        return (rates.filter(currency=currency) if currency else rates)[:120] if self.action == "list" else rates

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=False, methods=["post"], permission_classes=[IsOwner])
    def fetch(self, request):
        """Read the official TRM now."""
        try:
            stored = services.fetch_trm()
        except Exception:  # noqa: BLE001  external source; the detail stays in the log
            logger.exception("TRM fetch failed")
            return Response({"detail": "The TRM source could not be read.", "code": "source_unavailable"}, status=status.HTTP_502_BAD_GATEWAY)
        return Response({"days": stored})


class InvoiceSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source="client.name", read_only=True)
    project_name = serializers.CharField(source="project.name", read_only=True, default=None)
    overdue = serializers.SerializerMethodField()

    class Meta:
        model = Invoice
        fields = [
            "id", "number", "client", "client_name", "project", "project_name", "contract", "product", "concept", "issue_date",
            "due_date", "amount", "currency", "status", "paid_on", "overdue", "notes", "created_at",
        ]
        read_only_fields = ["status", "paid_on", "created_at"]

    def get_overdue(self, obj) -> bool:
        return obj.status == Invoice.Status.ISSUED and obj.due_date < timezone.localdate()

    def validate_currency(self, value):
        return value.upper()

    def validate(self, attrs):
        issue, due = attrs.get("issue_date", getattr(self.instance, "issue_date", None)), attrs.get("due_date", getattr(self.instance, "due_date", None))
        if issue and due and due < issue:
            raise serializers.ValidationError({"due_date": "Must be on or after the issue date."})
        if self.instance is not None and self.instance.status != Invoice.Status.DRAFT:
            raise serializers.ValidationError("Only a draft invoice can be edited.")
        return attrs


class PaidOnSerializer(serializers.Serializer):
    paid_on = serializers.DateField(required=False)


@extend_schema(tags=["finance"], parameters=[OpenApiParameter("status", str), OpenApiParameter("project", int), OpenApiParameter("client", int)])
class InvoiceViewSet(_Audited):
    serializer_class = InvoiceSerializer
    resource = "invoices"

    def get_queryset(self):
        invoices = Invoice.objects.select_related("client", "project")
        params = self.request.query_params
        if params.get("status") in Invoice.Status.values:
            invoices = invoices.filter(status=params["status"])
        for field in ("project", "client"):
            if params.get(field, "").isdigit():
                invoices = invoices.filter(**{f"{field}_id": int(params[field])})
        return invoices

    def perform_create(self, serializer):
        instance = serializer.save(created_by=self.request.user)
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=instance, object_label=instance.number, after=serializer.data, product_id=instance.product_id)

    def _move(self, request, move, note):
        invoice = self.get_object()
        try:
            move(invoice)
        except TaskStateError as exc:
            return conflict(exc, "invalid_state")
        record(request.user, ChangeRecord.Action.UPDATE, "invoices", instance=invoice, object_label=invoice.number, product_id=invoice.product_id, note=note)
        return Response(InvoiceSerializer(invoice).data)

    @extend_schema(request=None, responses=InvoiceSerializer)
    @action(detail=True, methods=["post"])
    def issue(self, request, pk=None):
        return self._move(request, services.issue_invoice, "Issued")

    @extend_schema(request=PaidOnSerializer, responses=InvoiceSerializer)
    @action(detail=True, methods=["post"])
    def paid(self, request, pk=None):
        data = PaidOnSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        paid_on = data.validated_data.get("paid_on") or timezone.localdate()
        return self._move(request, lambda invoice: services.mark_invoice_paid(invoice, paid_on), f"Paid on {paid_on.isoformat()}")

    @extend_schema(request=None, responses=InvoiceSerializer)
    @action(detail=True, methods=["post"])
    def void(self, request, pk=None):
        return self._move(request, services.void_invoice, "Voided")


class ExpenseSerializer(serializers.ModelSerializer):
    requested_by_name = serializers.SerializerMethodField()
    approved_by_name = serializers.SerializerMethodField()
    project_name = serializers.CharField(source="project.name", read_only=True, default=None)
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)

    class Meta:
        model = Expense
        fields = [
            "id", "date", "description", "category", "provider", "amount", "currency", "product", "product_name", "project", "project_name",
            "status", "requested_by_name", "approved_by_name", "approved_at", "paid_on", "notes", "created_at",
        ]
        read_only_fields = ["status", "approved_at", "paid_on", "created_at"]

    def _name(self, user):
        return (user.get_full_name() or user.get_username()) if user else None

    def get_requested_by_name(self, obj) -> str | None:
        return self._name(obj.requested_by)

    def get_approved_by_name(self, obj) -> str | None:
        return self._name(obj.approved_by)

    def validate_currency(self, value):
        return value.upper()

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError("Must be positive.")
        return value

    def validate(self, attrs):
        if self.instance is not None and self.instance.status != Expense.Status.REQUESTED:
            raise serializers.ValidationError("Only an expense waiting for approval can be edited.")
        return attrs


class ExpensePermission(IsVerifiedOSUser):
    """Everyone but read-only users may request; the owner decides and pays."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        return request.method in SAFE or access_for(request.user).role != OSRole.READ_ONLY


@extend_schema(tags=["finance"], parameters=[OpenApiParameter("status", str), OpenApiParameter("project", int), OpenApiParameter("product", int)])
class ExpenseViewSet(_Audited):
    serializer_class = ExpenseSerializer
    resource = "expenses"
    permission_classes = [ExpensePermission]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Expense.objects.none()
        access = access_for(self.request.user)
        expenses = Expense.objects.select_related("requested_by", "approved_by", "project", "product")
        if not (access.is_owner or access.role == OSRole.READ_ONLY):
            expenses = expenses.filter(requested_by=self.request.user)
        params = self.request.query_params
        if params.get("status") in Expense.Status.values:
            expenses = expenses.filter(status=params["status"])
        for field in ("project", "product"):
            if params.get(field, "").isdigit():
                expenses = expenses.filter(**{f"{field}_id": int(params[field])})
        return expenses

    def perform_create(self, serializer):
        instance = serializer.save(requested_by=self.request.user, status=Expense.Status.REQUESTED)
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=instance, object_label=instance.description, after=serializer.data, product_id=instance.product_id)

    def perform_destroy(self, instance):
        if instance.status not in (Expense.Status.REQUESTED, Expense.Status.REJECTED):
            raise serializers.ValidationError("An approved or paid expense stays on the books.")
        super().perform_destroy(instance)

    def _decide(self, request, move, note, action_name=ChangeRecord.Action.UPDATE):
        expense = self.get_object()
        try:
            move(expense)
        except TaskStateError as exc:
            return conflict(exc, "invalid_state")
        record(request.user, action_name, "expenses", instance=expense, object_label=expense.description, product_id=expense.product_id, note=note)
        return Response(ExpenseSerializer(expense).data)

    @extend_schema(request=None, responses=ExpenseSerializer)
    @action(detail=True, methods=["post"], permission_classes=[IsOwner])
    def approve(self, request, pk=None):
        return self._decide(request, lambda expense: services.approve_expense(expense, request.user), "Approved", ChangeRecord.Action.APPROVE)

    @extend_schema(request=None, responses=ExpenseSerializer)
    @action(detail=True, methods=["post"], permission_classes=[IsOwner])
    def reject(self, request, pk=None):
        return self._decide(request, lambda expense: services.reject_expense(expense, request.user), "Rejected", ChangeRecord.Action.REJECT)

    @extend_schema(request=PaidOnSerializer, responses=ExpenseSerializer)
    @action(detail=True, methods=["post"], permission_classes=[IsOwner])
    def pay(self, request, pk=None):
        data = PaidOnSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        paid_on = data.validated_data.get("paid_on") or timezone.localdate()
        return self._decide(request, lambda expense: services.pay_expense(expense, paid_on), f"Paid on {paid_on.isoformat()}")


@extend_schema(tags=["finance"], parameters=[MONTH], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([OfficeReader])
def overview(request):
    return Response(services.month_overview(_month(request)))


@extend_schema(tags=["finance"], parameters=[OpenApiParameter("months", int)], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([OfficeReader])
def cash_flow(request):
    months = request.query_params.get("months", "")
    return Response(services.cash_flow(min(int(months), 24) if months.isdigit() and int(months) > 0 else 6))


@extend_schema(tags=["finance"], parameters=[MONTH], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([OfficeReader])
def subscriptions(request):
    return Response(services.subscription_revenue(_month(request)))


@extend_schema(tags=["finance"], parameters=[MONTH], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([OfficeReader])
def profitability(request):
    products = services.product_profitability(_month(request))
    return Response({"month": products["month"], "products": products["products"], "projects": services.project_profitability()})


class FinanceReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinanceReport
        fields = ["id", "month", "body", "anomalies", "written_by_agent", "created_at"]


@extend_schema(tags=["finance"])
class FinanceReportViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [OfficeReader]
    serializer_class = FinanceReportSerializer
    queryset = FinanceReport.objects.all()

    @extend_schema(request=None, parameters=[MONTH], responses=FinanceReportSerializer)
    @action(detail=False, methods=["post"], permission_classes=[IsOwner])
    def compose(self, request):
        report = finance_actions.compose(_month(request))
        record(request.user, ChangeRecord.Action.UPDATE, "finance-reports", instance=report, object_label=str(report), note="Report written")
        return Response(FinanceReportSerializer(report).data)
