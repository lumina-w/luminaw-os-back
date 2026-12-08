"""Change requests: Development and Commercial propose writes, the owner approves or rejects them."""

from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from governance.access import access_for
from governance.audit import product_of, record
from governance.models import ChangeRecord
from governance.models import Approval
from governance.roles import Section
from os_ui.models import Client, Contact, ExternalLink, Opportunity, ProcessGuide, Product, Service, ToolLink
from work.events import publish

from api.permissions import IsOwner, IsVerifiedOSUser
from api.serializers import (
    ClientSerializer,
    ContactSerializer,
    ExternalLinkSerializer,
    OpportunitySerializer,
    ProcessGuideSerializer,
    ProductListSerializer,
    ServiceListSerializer,
    ToolLinkSerializer,
)

# resource name -> (model, serializer that validates and applies the write, section)
RESOURCES = {
    "products": (Product, ProductListSerializer, Section.CATALOG),
    "services": (Service, ServiceListSerializer, Section.CATALOG),
    "links": (ExternalLink, ExternalLinkSerializer, Section.TECHNICAL),
    "clients": (Client, ClientSerializer, Section.COMMERCIAL),
    "contacts": (Contact, ContactSerializer, Section.COMMERCIAL),
    "opportunities": (Opportunity, OpportunitySerializer, Section.COMMERCIAL),
    "tools": (ToolLink, ToolLinkSerializer, Section.TECHNICAL),
    "processes": (ProcessGuide, ProcessGuideSerializer, Section.TECHNICAL),
}


def _product_id(resource, payload, instance):
    if resource == "products" and instance is not None:
        return instance.pk
    if "product" in payload:
        return payload.get("product") or None
    return getattr(instance, "product_id", None)


def request_change(viewset, action_name, instance=None):
    """Validate a collaborator's proposed write and store it as a pending approval instead of applying it."""
    request, access = viewset.request, viewset.access
    resource = viewset.resource
    payload = {} if action_name == Approval.Action.DELETE else dict(request.data)
    if action_name != Approval.Action.DELETE:
        viewset.get_serializer(instance, data=payload, partial=instance is not None).is_valid(raise_exception=True)
    product_id = _product_id(resource, payload, instance)
    if product_id is not None and not access.allows_product(int(product_id)):
        raise PermissionDenied("That product is not assigned to you.")
    approval = Approval.objects.create(
        resource=resource,
        action=action_name,
        object_id=instance.pk if instance is not None else None,
        object_label=str(instance)[:200] if instance is not None else "",
        product_id=product_id,
        payload=payload,
        before=viewset.get_serializer(instance).data if instance is not None else None,
        requested_by=request.user,
    )
    before = approval.before
    proposed = None if action_name == Approval.Action.DELETE else {**(before or {}), **payload}
    record(request.user, ChangeRecord.Action.REQUEST, resource, instance=instance, before=before, after=proposed, product_id=product_id, approval=approval)
    publish("approval.requested", source="governance", instance=approval, product=product_id, actor=request.user, payload={"resource": resource, "action": action_name, "label": approval.object_label})
    return Response(ApprovalSerializer(approval).data, status=status.HTTP_202_ACCEPTED)


class ApprovalRequestMixin:
    """Owner writes apply directly; collaborators allowed to request changes get a pending approval (202)."""

    resource = None

    def _requests_change(self):
        return not self.access.can_write

    def create(self, request, *args, **kwargs):
        if self._requests_change():
            return request_change(self, Approval.Action.CREATE)
        return super().create(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        if self._requests_change():
            return request_change(self, Approval.Action.UPDATE, self.get_object())
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if self._requests_change():
            return request_change(self, Approval.Action.DELETE, self.get_object())
        return super().destroy(request, *args, **kwargs)

    # Direct (owner) writes: record each one with its diff.
    def perform_create(self, serializer):
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=instance, after=serializer.data, product_id=product_of(self.resource, instance))

    def perform_update(self, serializer):
        before = type(serializer)(serializer.instance, context=serializer.context).data
        instance = serializer.save()
        after = type(serializer)(instance, context=serializer.context).data
        record(self.request.user, ChangeRecord.Action.UPDATE, self.resource, instance=instance, before=before, after=after, product_id=product_of(self.resource, instance))

    def perform_destroy(self, instance):
        before, object_id, product_id = self.get_serializer(instance).data, instance.pk, product_of(self.resource, instance)
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, self.resource, instance=instance, object_id=object_id, before=before, product_id=product_id)


class ApprovalSerializer(serializers.ModelSerializer):
    requested_by_name = serializers.SerializerMethodField()
    decided_by_name = serializers.SerializerMethodField()
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)

    class Meta:
        model = Approval
        fields = [
            "id",
            "resource",
            "action",
            "object_id",
            "object_label",
            "product",
            "product_name",
            "payload",
            "before",
            "requested_by",
            "requested_by_name",
            "status",
            "decided_by",
            "decided_by_name",
            "decided_at",
            "decision_note",
            "applied_object_id",
            "created_at",
        ]
        read_only_fields = fields

    @staticmethod
    def _name(user):
        return (user.get_full_name().strip() or user.get_username()) if user else None

    def get_requested_by_name(self, obj) -> str | None:
        return self._name(obj.requested_by)

    def get_decided_by_name(self, obj) -> str | None:
        return self._name(obj.decided_by)


class DecisionSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, max_length=2000)


def apply(approval):
    """Apply an approved change through the same serializer the direct write uses; errors leave it pending.

    Returns (instance, before, after) so the decision is logged with what actually changed.
    """
    model, serializer_class, _ = RESOURCES[approval.resource]
    context = {"show_commercial": True}
    if approval.action == Approval.Action.CREATE:
        serializer = serializer_class(data=approval.payload, context=context)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return instance, None, serializer.data
    instance = model.objects.filter(pk=approval.object_id).first()
    if instance is None:
        raise serializers.ValidationError({"detail": "The record no longer exists."})
    before = serializer_class(instance, context=context).data
    if approval.action == Approval.Action.DELETE:
        instance.delete()
        return instance, before, None
    serializer = serializer_class(instance, data=approval.payload, partial=True, context=context)
    serializer.is_valid(raise_exception=True)
    instance = serializer.save()
    return instance, before, serializer_class(instance, context=context).data


@extend_schema(tags=["approvals"])
class ApprovalViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """The owner reviews every request; a collaborator sees their own."""

    serializer_class = ApprovalSerializer
    permission_classes = [IsVerifiedOSUser]

    def get_queryset(self):
        approvals = Approval.objects.select_related("requested_by", "decided_by", "product")
        if getattr(self, "swagger_fake_view", False):
            return approvals.none()
        if not access_for(self.request.user).is_owner:
            approvals = approvals.filter(requested_by=self.request.user)
        state = self.request.query_params.get("status")
        if state in Approval.Status.values:
            approvals = approvals.filter(status=state)
        return approvals

    def _decide(self, request, new_status):
        approval = self.get_object()
        if approval.status != Approval.Status.PENDING:
            return Response({"detail": "This request was already decided.", "code": "decided"}, status=status.HTTP_409_CONFLICT)
        decision = DecisionSerializer(data=request.data)
        decision.is_valid(raise_exception=True)
        with transaction.atomic():
            approval = Approval.objects.select_for_update().get(pk=approval.pk)
            if approval.status != Approval.Status.PENDING:
                return Response({"detail": "This request was already decided.", "code": "decided"}, status=status.HTTP_409_CONFLICT)
            note = decision.validated_data.get("note", "")
            if new_status == Approval.Status.APPROVED:
                instance, before, after = apply(approval)
                if approval.action != Approval.Action.DELETE:
                    approval.applied_object_id = instance.pk
                record(
                    request.user,
                    ChangeRecord.Action.APPROVE,
                    approval.resource,
                    instance=instance,
                    object_id=approval.applied_object_id or approval.object_id,
                    before=before,
                    after=after,
                    product_id=approval.product_id,
                    approval=approval,
                    note=note,
                )
            else:
                record(
                    request.user,
                    ChangeRecord.Action.REJECT,
                    approval.resource,
                    object_id=approval.object_id,
                    object_label=approval.object_label,
                    product_id=approval.product_id,
                    approval=approval,
                    note=note,
                )
            approval.status = new_status
            approval.decided_by = request.user
            approval.decided_at = timezone.now()
            approval.decision_note = note
            approval.save()
            publish(
                f"approval.{new_status}",
                source="governance",
                instance=approval,
                product=approval.product_id,
                actor=request.user,
                payload={"resource": approval.resource, "action": approval.action, "label": approval.object_label},
            )
        return Response(ApprovalSerializer(approval).data)

    @extend_schema(request=DecisionSerializer, responses=ApprovalSerializer)
    @action(detail=True, methods=["post"], permission_classes=[IsOwner])
    def approve(self, request, pk=None):
        return self._decide(request, Approval.Status.APPROVED)

    @extend_schema(request=DecisionSerializer, responses=ApprovalSerializer)
    @action(detail=True, methods=["post"], permission_classes=[IsOwner])
    def reject(self, request, pk=None):
        return self._decide(request, Approval.Status.REJECTED)
