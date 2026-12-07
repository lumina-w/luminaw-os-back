"""WhatsApp transport for the sales agent, through Bird (bird.com): verify and read Bird's webhooks, store the
conversation and send text messages.

The sales number is connected to Bird with coexistence, so it also stays in the WhatsApp Business app: what the
owner writes from the app reaches the webhook as an outbound message nobody here sent, and counts as the owner
taking the conversation over. Free text may only go to a contact who wrote in the last 24 hours (WhatsApp's
customer service window); anything else needs an approved template, which this module does not send yet. Nothing
here decides what to say: `sales_chat` does, in a queue job, after the webhook has stored the message.
"""

import base64
import hashlib
import hmac
import logging
import time
from datetime import timedelta

import httpx
from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from commercial.models import WhatsAppContact, WhatsAppMessage

logger = logging.getLogger(__name__)

SERVICE_WINDOW = timedelta(hours=24)
SIGNATURE_TOLERANCE = 300
MAX_TEXT = 4096
# Seconds to wait before answering, so a person who sends three short messages gets one reply.
REPLY_DELAY = 8
OPT_OUT_WORDS = {"stop", "baja", "parar", "no me escriban", "no me escribas", "cancelar suscripcion", "unsubscribe"}
STATUS_EVENTS = {
    "whatsapp.sent": WhatsAppMessage.Status.SENT,
    "whatsapp.delivered": WhatsAppMessage.Status.DELIVERED,
    "whatsapp.read": WhatsAppMessage.Status.READ,
    "whatsapp.failed": WhatsAppMessage.Status.FAILED,
    "whatsapp.rejected": WhatsAppMessage.Status.FAILED,
}
FORWARD = [WhatsAppMessage.Status.SENT, WhatsAppMessage.Status.DELIVERED, WhatsAppMessage.Status.READ]


class WhatsAppError(Exception):
    """Sending failed; the message is safe to store and show to people."""


def configured():
    return bool(settings.BIRD_API_KEY and settings.WHATSAPP_FROM_NUMBER and settings.BIRD_WEBHOOK_SECRET)


def valid_signature(body, headers, now=None):
    """Bird signs webhooks with the Standard Webhooks scheme: base64 HMAC-SHA256 of `id.timestamp.body`, keyed with
    the endpoint secret (`whsec_` plus base64). During a secret rotation the header carries several signatures."""
    secret = settings.BIRD_WEBHOOK_SECRET
    delivery, stamp, header = headers.get("webhook-id", ""), headers.get("webhook-timestamp", ""), headers.get("webhook-signature", "")
    if not secret or not delivery or not stamp or not header:
        return False
    try:
        key = base64.b64decode(secret.removeprefix("whsec_"))
        sent_at = int(stamp)
    except ValueError:
        return False
    if abs((now or time.time()) - sent_at) > SIGNATURE_TOLERANCE:
        return False
    signed = f"{delivery}.{stamp}.".encode() + body
    expected = base64.b64encode(hmac.new(key, signed, hashlib.sha256).digest()).decode()
    for candidate in header.split():
        version, _, signature = candidate.partition(",")
        if version == "v1" and hmac.compare_digest(expected, signature):
            return True
    return False


def _address(party):
    """The contact's WhatsApp address: their E.164 number, or the business-scoped user ID when WhatsApp hides it."""
    party = party or {}
    return party.get("phone_number") or party.get("bsuid") or ""


def _text_of(data):
    if "text" in data:
        return (data["text"] or {}).get("body", "")
    for arm in ("interactive_reply", "button"):
        if arm in data:
            reply = data[arm] or {}
            return reply.get("title") or reply.get("text") or reply.get("id") or ""
    kind = next((arm for arm in ("audio", "image", "video", "document", "sticker", "location", "contact_cards") if arm in data), "unknown")
    # Audio, images, stickers, locations: the agent only reads text for now.
    return f"[{kind}]"


def is_opt_out(text):
    return text.strip().lower().strip(".!¡ ") in OPT_OUT_WORDS


def receive(payload):
    """Store one webhook event. Returns the contact to answer, or None."""
    if not isinstance(payload, dict):
        return None
    kind, data = payload.get("type"), payload.get("data") or {}
    if not isinstance(data, dict):
        return None
    if kind == "whatsapp.received":
        if (data.get("to") or {}).get("phone_number") not in (None, settings.WHATSAPP_FROM_NUMBER):
            return None
        return _store_inbound(data)
    if kind in STATUS_EVENTS:
        _store_status(kind, data)
    return None


def _store_inbound(data):
    sender, message_id = data.get("from") or {}, data.get("whatsapp_id")
    address = _address(sender)
    if not address or not message_id:
        return None
    text = _text_of(data)
    profile_name = (sender.get("display_name") or "")[:200]
    now = timezone.now()
    with transaction.atomic():
        contact, _ = WhatsAppContact.objects.select_for_update().get_or_create(wa_id=address, defaults={"profile_name": profile_name})
        try:
            with transaction.atomic():
                WhatsAppMessage.objects.create(contact=contact, direction=WhatsAppMessage.Direction.INBOUND, wa_message_id=message_id, text=text, status=WhatsAppMessage.Status.RECEIVED)
        except IntegrityError:
            # Bird delivers at least once: a message already stored is not answered twice.
            return None
        contact.last_inbound_at = now
        if profile_name and not contact.profile_name:
            contact.profile_name = profile_name
        if is_opt_out(text):
            contact.opted_out_at = now
        elif contact.opted_out_at is not None:
            # Writing again after opting out is a new conversation the person started.
            contact.opted_out_at = None
        contact.save()
    return contact


def _store_status(kind, data):
    message_id = data.get("whatsapp_id")
    if not message_id:
        return
    message = WhatsAppMessage.objects.filter(wa_message_id=message_id, direction=WhatsAppMessage.Direction.OUTBOUND).first()
    if message is None:
        _store_app_echo(kind, data)
        return
    mapped = STATUS_EVENTS[kind]
    if mapped == WhatsAppMessage.Status.FAILED:
        message.status, message.error = mapped, str(data.get("error") or data.get("reason") or "failed")[:300]
    elif message.status in FORWARD and FORWARD.index(mapped) > FORWARD.index(message.status):
        message.status = mapped
    else:
        return
    message.save(update_fields=["status", "error"])


def _store_app_echo(kind, data):
    """An outbound message this module did not send was written by the owner in the WhatsApp Business app: keep it
    in the conversation and keep the agent out of a conversation a person is handling."""
    if kind == "whatsapp.failed" or kind == "whatsapp.rejected" or data.get("direction") != "outbound":
        return
    contact = WhatsAppContact.objects.filter(wa_id=_address(data.get("to"))).first()
    if contact is None:
        return
    text = _text_of(data) if any(arm in data for arm in ("text", "audio", "image", "video", "document", "sticker")) else "[sent from the WhatsApp Business app]"
    try:
        with transaction.atomic():
            echo = WhatsAppMessage.objects.create(contact=contact, direction=WhatsAppMessage.Direction.OUTBOUND, wa_message_id=data["whatsapp_id"], text=text, status=STATUS_EVENTS[kind])
    except IntegrityError:
        return
    contact.messages.filter(direction=WhatsAppMessage.Direction.INBOUND, answered=False, created_at__lte=echo.created_at).update(answered=True)
    if not contact.human_takeover:
        contact.human_takeover = True
        contact.save(update_fields=["human_takeover", "updated_at"])


def in_service_window(contact, now=None):
    now = now or timezone.now()
    return contact.last_inbound_at is not None and now - contact.last_inbound_at < SERVICE_WINDOW


def send_text(contact, text, *, run=None, user=None, client=None, confirming_opt_out=False):
    """Send free text inside the service window and store it. Raises WhatsAppError when it cannot be sent."""
    text = text.strip()[:MAX_TEXT]
    if not text:
        raise WhatsAppError("The message is empty.")
    if not configured():
        raise WhatsAppError("WhatsApp is not configured.")
    if contact.opted_out_at is not None and not confirming_opt_out:
        raise WhatsAppError("The contact asked not to be written to.")
    if not in_service_window(contact):
        raise WhatsAppError("More than 24 hours since the contact wrote; only an approved template may be sent.")
    stored = WhatsAppMessage.objects.create(contact=contact, direction=WhatsAppMessage.Direction.OUTBOUND, text=text, status=WhatsAppMessage.Status.FAILED, run=run, sent_by=user)
    body = {"to": contact.wa_id, "from": settings.WHATSAPP_FROM_NUMBER, "text": {"body": text, "preview_url": False}, "reference": f"os-whatsapp-{stored.pk}"}
    try:
        http = client or httpx.Client(timeout=10, follow_redirects=False)
        try:
            response = http.post(f"{settings.BIRD_API_URL}/v1/whatsapp/messages", json=body, headers={"Authorization": f"Bearer {settings.BIRD_API_KEY}"})
        finally:
            if client is None:
                http.close()
        response.raise_for_status()
        message_id = response.json()["id"]
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
        status = getattr(getattr(exc, "response", None), "status_code", None)
        logger.warning("whatsapp.send failed contact=%s status=%s error=%s", contact.pk, status, type(exc).__name__)
        stored.error = f"WhatsApp answered {status}." if status else "WhatsApp could not be reached."
        stored.save(update_fields=["error"])
        raise WhatsAppError(stored.error) from exc
    stored.wa_message_id, stored.status = message_id, WhatsAppMessage.Status.SENT
    stored.save(update_fields=["wa_message_id", "status"])
    contact.messages.filter(direction=WhatsAppMessage.Direction.INBOUND, answered=False, created_at__lte=stored.created_at).update(answered=True)
    return stored
