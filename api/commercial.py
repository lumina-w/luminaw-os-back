"""Complete commercial cycle (stage 2.1): proposal templates, proposals with versions and approval,
contracts with renewals, demos and the cycle's figures. The owner, read-only users and anyone with the
commercial section read, scoped to the opportunities and clients they may see; salespeople write
proposals and demos; the owner approves proposals and writes contracts and templates."""

from collections import defaultdict
from datetime import timedelta

from django.db import connection, transaction
from django.db.models import Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from commercial import services
from commercial.models import Contract, Demo, Proposal, ProposalTemplate, ProposalVersion
from governance.access import access_for
from governance.audit import record
from governance.models import ChangeRecord
from governance.roles import OSRole, Section
from os_ui.models import Opportunity
from work import engine
from work.engine import TaskStateError
from work.models import Department

from api.errors import AGENT_FALLBACK, conflict, public_detail
from api.permissions import IsOwner, IsVerifiedOSUser
from api.views import scoped_clients, scoped_opportunities

SAFE = ("GET", "HEAD", "OPTIONS")


def _can_read(access):
    return access.is_owner or access.role == OSRole.READ_ONLY or access.can_see(Section.COMMERCIAL)


def _can_sell(access):
    return access.is_owner or (access.role != OSRole.READ_ONLY and access.can_see(Section.COMMERCIAL))


class CommercialPermission(IsVerifiedOSUser):
    """Reads for commercial readers; writes for the owner and salespeople."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        access = access_for(request.user)
        return _can_read(access) if request.method in SAFE else _can_sell(access)


class OwnerWritesPermission(CommercialPermission):
    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        return request.method in SAFE or access_for(request.user).is_owner


def _opportunities(request):
    access = access_for(request.user)
    if access.is_owner or access.role == OSRole.READ_ONLY:
        return Opportunity.objects.all()
    return scoped_opportunities(access)


class ProposalTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProposalTemplate
        fields = ["id", "name", "body", "active", "created_at"]
        read_only_fields = ["created_at"]


@extend_schema(tags=["commercial"])
class ProposalTemplateViewSet(viewsets.ModelViewSet):
    permission_classes = [OwnerWritesPermission]
    serializer_class = ProposalTemplateSerializer
    queryset = ProposalTemplate.objects.all()

    def perform_create(self, serializer):
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.CREATE, "proposal-templates", instance=instance, after=serializer.data)

    def perform_update(self, serializer):
        before = self.get_serializer(serializer.instance).data
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, "proposal-templates", instance=instance, before=before, after=serializer.data)

    def perform_destroy(self, instance):
        before, pk = self.get_serializer(instance).data, instance.pk
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, "proposal-templates", object_id=pk, object_label=before["name"], before=before)


class ProposalVersionSerializer(serializers.ModelSerializer):
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = ProposalVersion
        fields = ["id", "number", "body", "amount", "currency", "notes", "created_by_name", "created_at"]

    def get_created_by_name(self, obj) -> str:
        user = obj.created_by
        return (user.get_full_name() or user.get_username()) if user else ""


class ProposalSerializer(serializers.ModelSerializer):
    opportunity_name = serializers.CharField(source="opportunity.party_name", read_only=True)
    client_name = serializers.CharField(source="opportunity.client.name", read_only=True, default=None)
    current = serializers.SerializerMethodField()
    versions = ProposalVersionSerializer(many=True, read_only=True)
    approved_by_name = serializers.SerializerMethodField()
    # Write-only fields of the first version.
    body = serializers.CharField(write_only=True, required=False, allow_blank=True)
    amount = serializers.DecimalField(max_digits=14, decimal_places=2, write_only=True, required=False, allow_null=True)
    currency = serializers.CharField(max_length=3, write_only=True, required=False, allow_blank=True)

    class Meta:
        model = Proposal
        fields = [
            "id", "opportunity", "opportunity_name", "client_name", "template", "title", "status", "valid_until",
            "drafted_by_agent", "approved_by_name", "approved_at", "sent_at", "decided_at", "created_at", "updated_at",
            "current", "versions", "body", "amount", "currency",
        ]
        read_only_fields = ["status", "drafted_by_agent", "approved_at", "sent_at", "decided_at", "created_at", "updated_at"]

    def get_current(self, obj) -> dict | None:
        version = obj.current
        return ProposalVersionSerializer(version).data if version else None

    def get_approved_by_name(self, obj) -> str | None:
        user = obj.approved_by
        return (user.get_full_name() or user.get_username()) if user else None

    def validate_opportunity(self, value):
        if not _opportunities(self.context["request"]).filter(pk=value.pk).exists():
            raise serializers.ValidationError("That opportunity is not in your scope.")
        return value

    def validate_currency(self, value):
        return value.upper()

    def validate(self, attrs):
        if attrs.get("amount") is not None and not attrs.get("currency"):
            raise serializers.ValidationError({"currency": "Required with an amount."})
        if not (attrs.get("body") or "").strip() and not attrs.get("template"):
            raise serializers.ValidationError({"body": "Write the proposal or choose a template."})
        return attrs

    def create(self, validated):
        opportunity, template = validated["opportunity"], validated.get("template")
        amount, currency = validated.get("amount"), validated.get("currency", "")
        body = (validated.get("body") or "").strip() or services.render_template(template, opportunity, amount, currency)
        return services.create_proposal(
            opportunity, self.context["request"].user, title=validated["title"], body=body, amount=amount, currency=currency,
            template=template, valid_until=validated.get("valid_until"),
        )


class ReviseSerializer(serializers.Serializer):
    body = serializers.CharField()
    amount = serializers.DecimalField(max_digits=14, decimal_places=2, required=False, allow_null=True)
    currency = serializers.CharField(max_length=3, required=False, allow_blank=True)
    notes = serializers.CharField(max_length=300, required=False, allow_blank=True)

    def validate_currency(self, value):
        return value.upper()

    def validate(self, attrs):
        if attrs.get("amount") is not None and not attrs.get("currency"):
            raise serializers.ValidationError({"currency": "Required with an amount."})
        return attrs


class OutcomeSerializer(serializers.Serializer):
    outcome = serializers.ChoiceField(choices=[Proposal.Status.ACCEPTED, Proposal.Status.REJECTED])


@extend_schema(tags=["commercial"], parameters=[OpenApiParameter("opportunity", int), OpenApiParameter("status", str)])
class ProposalViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    permission_classes = [CommercialPermission]
    serializer_class = ProposalSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Proposal.objects.none()
        proposals = Proposal.objects.filter(opportunity__in=_opportunities(self.request)).select_related("opportunity__client", "approved_by").prefetch_related("versions__created_by")
        params = self.request.query_params
        if params.get("opportunity", "").isdigit():
            proposals = proposals.filter(opportunity_id=int(params["opportunity"]))
        if params.get("status") in Proposal.Status.values:
            proposals = proposals.filter(status=params["status"])
        return proposals

    def perform_create(self, serializer):
        proposal = serializer.save()
        record(self.request.user, ChangeRecord.Action.CREATE, "proposals", instance=proposal, object_label=proposal.title, product_id=proposal.opportunity.product_id)

    def _move(self, request, move, note, action_name=ChangeRecord.Action.UPDATE):
        proposal = self.get_object()
        try:
            move(proposal)
        except TaskStateError as exc:
            return conflict(exc, "invalid_state")
        record(request.user, action_name, "proposals", instance=proposal, object_label=proposal.title, product_id=proposal.opportunity.product_id, note=note)
        return Response(ProposalSerializer(Proposal.objects.get(pk=proposal.pk), context={"request": request}).data)

    @extend_schema(request=ReviseSerializer, responses=ProposalSerializer)
    @action(detail=True, methods=["post"])
    def revise(self, request, pk=None):
        data = ReviseSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        values = data.validated_data
        return self._move(
            request,
            lambda proposal: services.revise(proposal, request.user, body=values["body"], amount=values.get("amount"), currency=values.get("currency", ""), notes=values.get("notes", "")),
            "New version",
        )

    @extend_schema(request=None, responses=ProposalSerializer)
    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        return self._move(request, lambda proposal: services.submit(proposal, request.user), "Submitted for approval")

    @extend_schema(request=None, responses=ProposalSerializer)
    @action(detail=True, methods=["post"], permission_classes=[IsOwner])
    def approve(self, request, pk=None):
        return self._move(request, lambda proposal: services.approve(proposal, request.user), "Approved for sending", ChangeRecord.Action.APPROVE)

    @extend_schema(request=None, responses=ProposalSerializer)
    @action(detail=True, methods=["post"], url_path="return", permission_classes=[IsOwner])
    def return_to_draft(self, request, pk=None):
        return self._move(request, services.return_to_draft, "Returned to draft")

    @extend_schema(request=None, responses=ProposalSerializer)
    @action(detail=True, methods=["post"], url_path="mark-sent")
    def mark_sent(self, request, pk=None):
        return self._move(request, services.mark_sent, "Marked sent")

    @extend_schema(request=OutcomeSerializer, responses=ProposalSerializer)
    @action(detail=True, methods=["post"])
    def outcome(self, request, pk=None):
        data = OutcomeSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        outcome = data.validated_data["outcome"]
        return self._move(request, lambda proposal: services.decide(proposal, request.user, outcome), f"Client {outcome}")

    @extend_schema(request=None, responses=ProposalSerializer)
    @action(detail=True, methods=["post"])
    def withdraw(self, request, pk=None):
        return self._move(request, services.withdraw, "Withdrawn")


class ContractSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source="client.name", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    service_name = serializers.CharField(source="service.name", read_only=True, default=None)
    renewal_due = serializers.SerializerMethodField()

    class Meta:
        model = Contract
        fields = [
            "id", "client", "client_name", "opportunity", "proposal", "product", "product_name", "service", "service_name",
            "title", "status", "start_date", "end_date", "renewal_date", "auto_renew", "notice_days", "value", "currency",
            "billing", "notes", "renewal_due", "created_at", "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]

    def get_renewal_due(self, obj) -> bool:
        return obj.renewal_due()

    def validate_currency(self, value):
        return value.upper()

    def validate(self, attrs):
        start, end = attrs.get("start_date", getattr(self.instance, "start_date", None)), attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start and end and end < start:
            raise serializers.ValidationError({"end_date": "Must be on or after the start date."})
        return attrs


@extend_schema(tags=["commercial"], parameters=[OpenApiParameter("client", int), OpenApiParameter("status", str), OpenApiParameter("renewal_due", bool)])
class ContractViewSet(viewsets.ModelViewSet):
    permission_classes = [OwnerWritesPermission]
    serializer_class = ContractSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Contract.objects.none()
        access = access_for(self.request.user)
        contracts = Contract.objects.select_related("client", "product", "service")
        if not (access.is_owner or access.role == OSRole.READ_ONLY):
            contracts = contracts.filter(client__in=scoped_clients(access))
        params = self.request.query_params
        if params.get("client", "").isdigit():
            contracts = contracts.filter(client_id=int(params["client"]))
        if params.get("status") in Contract.Status.values:
            contracts = contracts.filter(status=params["status"])
        if params.get("renewal_due") in ("1", "true"):
            contracts = [contract for contract in contracts if contract.renewal_due()]
        return contracts

    def perform_create(self, serializer):
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.CREATE, "contracts", instance=instance, after=serializer.data, product_id=instance.product_id)

    def perform_update(self, serializer):
        before = self.get_serializer(serializer.instance).data
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, "contracts", instance=instance, before=before, after=self.get_serializer(instance).data, product_id=instance.product_id)

    def perform_destroy(self, instance):
        before, pk, product_id = self.get_serializer(instance).data, instance.pk, instance.product_id
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, "contracts", object_id=pk, object_label=before["title"], before=before, product_id=product_id)

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["post"], permission_classes=[CommercialPermission])
    def renew(self, request, pk=None):
        """Open the renewal opportunity (once per renewal date)."""
        contract = self.get_object()
        try:
            opportunity, created = services.start_renewal(contract, request.user)
        except TaskStateError as exc:
            return conflict(exc, "invalid_state")
        if created:
            record(request.user, ChangeRecord.Action.CREATE, "opportunities", instance=opportunity, object_label=opportunity.party_name, product_id=opportunity.product_id, note=f"Renewal of contract #{contract.pk}")
        return Response({"opportunity": opportunity.pk, "created": created}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class DemoSerializer(serializers.ModelSerializer):
    opportunity_name = serializers.CharField(source="opportunity.party_name", read_only=True)

    class Meta:
        model = Demo
        fields = ["id", "opportunity", "opportunity_name", "scheduled_at", "attendees", "outcome", "notes", "created_at"]
        read_only_fields = ["created_at"]

    def validate_opportunity(self, value):
        if not _opportunities(self.context["request"]).filter(pk=value.pk).exists():
            raise serializers.ValidationError("That opportunity is not in your scope.")
        return value


@extend_schema(tags=["commercial"], parameters=[OpenApiParameter("opportunity", int), OpenApiParameter("upcoming", bool)])
class DemoViewSet(viewsets.ModelViewSet):
    permission_classes = [CommercialPermission]
    serializer_class = DemoSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Demo.objects.none()
        demos = Demo.objects.filter(opportunity__in=_opportunities(self.request)).select_related("opportunity")
        params = self.request.query_params
        if params.get("opportunity", "").isdigit():
            demos = demos.filter(opportunity_id=int(params["opportunity"]))
        if params.get("upcoming") in ("1", "true"):
            demos = demos.filter(scheduled_at__gte=timezone.now(), outcome=Demo.Outcome.SCHEDULED).order_by("scheduled_at")
        return demos

    def perform_create(self, serializer):
        instance = serializer.save(created_by=self.request.user)
        record(self.request.user, ChangeRecord.Action.CREATE, "demos", instance=instance, after=serializer.data, product_id=instance.opportunity.product_id)

    def perform_update(self, serializer):
        before = self.get_serializer(serializer.instance).data
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, "demos", instance=instance, before=before, after=self.get_serializer(instance).data, product_id=instance.opportunity.product_id)

    def perform_destroy(self, instance):
        before, pk, product_id = self.get_serializer(instance).data, instance.pk, instance.opportunity.product_id
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, "demos", object_id=pk, object_label=before["opportunity_name"], before=before, product_id=product_id)


def _sum_by_currency(rows, amount="amount", currency="currency"):
    totals = defaultdict(lambda: 0)
    for row in rows:
        if row[amount] is not None and row[currency]:
            totals[row[currency]] += row[amount]
    return {code: str(total) for code, total in sorted(totals.items())}


@extend_schema(tags=["commercial"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([CommercialPermission])
def commercial_summary(request):
    """The cycle's figures within the caller's scope. Amounts stay per currency, never added across currencies."""
    today, now = timezone.localdate(), timezone.now()
    opportunities = _opportunities(request)
    open_ = opportunities.exclude(stage__in=[Opportunity.Stage.WON, Opportunity.Stage.LOST])
    since = now - timedelta(days=90)
    closed = opportunities.filter(updated_at__gte=since, stage__in=[Opportunity.Stage.WON, Opportunity.Stage.LOST])
    won, lost = closed.filter(stage=Opportunity.Stage.WON).count(), closed.filter(stage=Opportunity.Stage.LOST).count()
    proposals = Proposal.objects.filter(opportunity__in=opportunities)
    access = access_for(request.user)
    contracts = Contract.objects.all() if access.is_owner or access.role == OSRole.READ_ONLY else Contract.objects.filter(client__in=scoped_clients(access))
    active = contracts.filter(status=Contract.Status.ACTIVE)
    renewals = [contract for contract in active.exclude(renewal_date=None) if contract.renewal_date <= today + timedelta(days=60)]
    return Response(
        {
            "pipeline": {
                "open": open_.count(),
                "by_stage": {row["stage"]: row["total"] for row in open_.values("stage").annotate(total=Count("id"))},
                "value": _sum_by_currency(open_.values("amount", "currency")),
                "by_kind": {row["kind"]: row["total"] for row in open_.values("kind").annotate(total=Count("id"))},
            },
            "conversion_90d": {"won": won, "lost": lost, "rate": round(won / (won + lost), 3) if won + lost else None},
            "won_90d_by_kind": {row["kind"]: row["total"] for row in closed.filter(stage=Opportunity.Stage.WON).values("kind").annotate(total=Count("id"))},
            "proposals": {row["status"]: row["total"] for row in proposals.values("status").annotate(total=Count("id"))},
            "contracts": {
                "active": active.count(),
                "value": _sum_by_currency(active.values("value", "currency"), amount="value"),
                "renewals_60d": [
                    {"id": contract.pk, "title": contract.title, "client": contract.client.name, "renewal_date": contract.renewal_date.isoformat(), "value": str(contract.value), "currency": contract.currency}
                    for contract in sorted(renewals, key=lambda item: item.renewal_date)
                ],
            },
            "demos_upcoming": Demo.objects.filter(opportunity__in=opportunities, outcome=Demo.Outcome.SCHEDULED, scheduled_at__gte=now).count(),
        }
    )


class DraftProposalSerializer(serializers.Serializer):
    template = serializers.PrimaryKeyRelatedField(queryset=ProposalTemplate.objects.filter(active=True), required=False, allow_null=True)


@extend_schema(tags=["commercial"], request=DraftProposalSerializer, responses=OpenApiTypes.OBJECT)
@api_view(["POST"])
@permission_classes([CommercialPermission])
def draft_proposal(request, pk):
    """Ask the commercial agent for a proposal draft. Queued on PostgreSQL (202); run inline on local SQLite."""
    opportunity = get_object_or_404(_opportunities(request), pk=pk)
    data = DraftProposalSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    template = data.validated_data.get("template")
    params = {"opportunity": opportunity.pk, **({"template": template.pk} if template else {})}
    with transaction.atomic():
        task = engine.spawn(
            title=f"Proposal draft: {opportunity.party_name}", department=Department.COMMERCIAL, product=opportunity.product,
            action="agents.draft_proposal", params=params, created_by=request.user, max_attempts=1,
        )
    record(request.user, ChangeRecord.Action.CREATE, "tasks", instance=task, object_label=task.title, product_id=task.product_id, note="Asked the commercial agent for a proposal")
    if connection.vendor == "postgresql":
        return Response({"task": task.pk, "queued": True}, status=status.HTTP_202_ACCEPTED)
    run = engine.execute(task.pk)
    task.refresh_from_db()
    return Response({"task": task.pk, "queued": False, "status": task.status, "proposal": (task.result or {}).get("proposal"), "error": public_detail(run.error, AGENT_FALLBACK) if run and run.error else ""})
