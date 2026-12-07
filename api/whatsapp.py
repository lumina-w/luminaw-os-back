"""The owner's view of the sales WhatsApp: conversations, replying as a person and handing a conversation back to
the agent."""

from django.db.models import Max
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from commercial import whatsapp
from commercial.models import WhatsAppContact, WhatsAppMessage
from governance.audit import record
from governance.models import ChangeRecord

from api.permissions import IsOwner

SEND_FAILED = {
    "WhatsApp is not configured.",
    "The contact asked not to be written to.",
    "More than 24 hours since the contact wrote; only an approved template may be sent.",
}


def serialize_contact(contact):
    return {
        "id": contact.pk,
        "wa_id": contact.wa_id,
        "name": contact.name or contact.profile_name,
        "company": contact.company,
        "product": contact.product.name if contact.product else None,
        "notes": contact.notes,
        "human_takeover": contact.human_takeover,
        "opted_out": contact.opted_out_at is not None,
        "in_service_window": whatsapp.in_service_window(contact),
        "last_inbound_at": contact.last_inbound_at,
    }


def serialize_message(message):
    return {
        "id": message.pk,
        "direction": message.direction,
        "text": message.text,
        "status": message.status,
        "error": message.error,
        "by": "agent" if message.run_id else ("person" if message.direction == WhatsAppMessage.Direction.OUTBOUND else "contact"),
        "created_at": message.created_at,
    }


class SendSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=whatsapp.MAX_TEXT)


class TakeoverSerializer(serializers.Serializer):
    human_takeover = serializers.BooleanField()


@extend_schema(tags=["whatsapp"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([IsOwner])
def conversations(request):
    """Every WhatsApp conversation, the latest first."""
    contacts = WhatsAppContact.objects.select_related("product").annotate(last=Max("messages__created_at")).order_by("-last")[:200]
    return Response([serialize_contact(contact) for contact in contacts])


@extend_schema(tags=["whatsapp"], request=SendSerializer, responses=OpenApiTypes.OBJECT)
@api_view(["GET", "POST"])
@permission_classes([IsOwner])
def conversation_messages(request, pk):
    """GET reads the conversation. POST answers as a person, which also silences the agent for this contact."""
    contact = get_object_or_404(WhatsAppContact.objects.select_related("product"), pk=pk)
    if request.method == "GET":
        messages = list(contact.messages.order_by("-created_at", "-pk")[:200])[::-1]
        return Response({"contact": serialize_contact(contact), "messages": [serialize_message(message) for message in messages]})
    body = SendSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    if not contact.human_takeover:
        contact.human_takeover = True
        contact.save(update_fields=["human_takeover", "updated_at"])
    try:
        message = whatsapp.send_text(contact, body.validated_data["text"], user=request.user)
    except whatsapp.WhatsAppError as exc:
        detail = str(exc) if str(exc) in SEND_FAILED else "WhatsApp did not accept the message. Try again in a moment."
        return Response({"detail": detail, "code": "whatsapp_failed"}, status=409)
    record(request.user, ChangeRecord.Action.CREATE, "whatsapp", instance=message, object_label=str(contact), note=message.text[:200])
    return Response(serialize_message(message), status=201)


@extend_schema(tags=["whatsapp"], request=TakeoverSerializer, responses=OpenApiTypes.OBJECT)
@api_view(["POST"])
@permission_classes([IsOwner])
def conversation_takeover(request, pk):
    """Take the conversation from the agent, or give it back; given back, the agent answers anything still pending."""
    contact = get_object_or_404(WhatsAppContact.objects.select_related("product"), pk=pk)
    body = TakeoverSerializer(data=request.data)
    body.is_valid(raise_exception=True)
    contact.human_takeover = body.validated_data["human_takeover"]
    contact.save(update_fields=["human_takeover", "updated_at"])
    record(request.user, ChangeRecord.Action.UPDATE, "whatsapp", instance=contact, object_label=str(contact), note=f"human_takeover={contact.human_takeover}")
    if not contact.human_takeover and contact.messages.filter(direction=WhatsAppMessage.Direction.INBOUND, answered=False).exists():
        from commercial.tasks import queue_whatsapp_reply

        queue_whatsapp_reply(contact.pk)
    return Response(serialize_contact(contact))
