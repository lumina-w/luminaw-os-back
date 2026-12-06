"""WhatsApp Cloud API transport for the sales agent: verify and read Meta's webhooks, store the conversation and send
text messages.

Free text may only go to a contact who wrote in the last 24 hours (Meta's customer service window); anything else
needs an approved template, which this module does not send yet. Nothing here decides what to say: `sales_chat`
does, in a queue job, after the webhook has stored the message.
"""

import hashlib
import hmac
import logging
from datetime import timedelta

import httpx
from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from .models import WhatsAppContact, WhatsAppMessage

logger = logging.getLogger(__name__)

SERVICE_WINDOW = timedelta(hours=24)
MAX_TEXT = 4096
# Seconds to wait before answering, so a person who sends three short messages gets one reply.
REPLY_DELAY = 8
OPT_OUT_WORDS = {"stop", "baja", "parar", "no me escriban", "no me escribas", "cancelar suscripcion", "unsubscribe"}
STATUS_MAP = {
    "sent": WhatsAppMessage.Status.SENT,
    "delivered": WhatsAppMessage.Status.DELIVERED,
    "read": WhatsAppMessage.Status.READ,
    "failed": WhatsAppMessage.Status.FAILED,
}


class WhatsAppError(Exception):
    """Sending failed; the message is safe to store and show to people."""


def configured():
    return bool(settings.WHATSAPP_ACCESS_TOKEN and settings.WHATSAPP_PHONE_NUMBER_ID and settings.WHATSAPP_APP_SECRET)


def valid_signature(body, header):
    """Meta signs every webhook with the app secret: `X-Hub-Signature-256: sha256=<hex>`."""
    if not settings.WHATSAPP_APP_SECRET or not header or not header.startswith("sha256="):
        return False
    expected = hmac.new(settings.WHATSAPP_APP_SECRET.encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, header.removeprefix("sha256="))


def verify_subscription(params):
    """The GET handshake Meta does when the webhook is registered. Returns the challenge, or None."""
    if not settings.WHATSAPP_VERIFY_TOKEN:
        return None
    if params.get("hub.mode") != "subscribe":
        return None
    if not hmac.compare_digest(params.get("hub.verify_token", ""), settings.WHATSAPP_VERIFY_TOKEN):
        return None
    return params.get("hub.challenge", "")


def _text_of(message):
    kind = message.get("type")
    if kind == "text":
        return message.get("text", {}).get("body", "")
    if kind == "button":
        return message.get("button", {}).get("text", "")
    if kind == "interactive":
        reply = message.get("interactive", {})
        chosen = reply.get("button_reply") or reply.get("list_reply") or {}
        return chosen.get("title", "")
    # Audio, images, stickers, locations: the agent only reads text for now.
    return f"[{kind or 'unknown'}]"


def is_opt_out(text):
    return text.strip().lower().strip(".!¡ ") in OPT_OUT_WORDS


def receive(payload):
    """Store the messages and delivery statuses of one webhook call. Returns the contacts that wrote, in order."""
    contacts = []
    for entry in payload.get("entry", []) if isinstance(payload, dict) else []:
        for change in entry.get("changes", []):
            value = change.get("value", {})
            if change.get("field") != "messages":
                continue
            if value.get("metadata", {}).get("phone_number_id") not in (None, settings.WHATSAPP_PHONE_NUMBER_ID):
                continue
            names = {item.get("wa_id"): item.get("profile", {}).get("name", "") for item in value.get("contacts", [])}
            for message in value.get("messages", []):
                contact = _store_inbound(message, names.get(message.get("from"), ""))
                if contact is not None and contact not in contacts:
                    contacts.append(contact)
            for status in value.get("statuses", []):
                _store_status(status)
    return contacts


def _store_inbound(message, profile_name):
    wa_id, message_id = message.get("from"), message.get("id")
    if not wa_id or not message_id:
        return None
    text = _text_of(message)[:MAX_TEXT]
    now = timezone.now()
    with transaction.atomic():
        contact, _ = WhatsAppContact.objects.select_for_update().get_or_create(wa_id=wa_id, defaults={"profile_name": profile_name[:200]})
        try:
            with transaction.atomic():
                WhatsAppMessage.objects.create(contact=contact, direction=WhatsAppMessage.Direction.INBOUND, wa_message_id=message_id, text=text, status=WhatsAppMessage.Status.RECEIVED)
        except IntegrityError:
            # Meta retries webhooks: a message already stored is not answered twice.
            return None
        contact.last_inbound_at = now
        if profile_name and not contact.profile_name:
            contact.profile_name = profile_name[:200]
        if is_opt_out(text):
            contact.opted_out_at = now
        elif contact.opted_out_at is not None:
            # Writing again after opting out is a new conversation the person started.
            contact.opted_out_at = None
        contact.save()
    return contact


def _store_status(status):
    mapped = STATUS_MAP.get(status.get("status"))
    if mapped is None or not status.get("id"):
        return
    message = WhatsAppMessage.objects.filter(wa_message_id=status["id"], direction=WhatsAppMessage.Direction.OUTBOUND).first()
    if message is None:
        return
    order = [WhatsAppMessage.Status.SENT, WhatsAppMessage.Status.DELIVERED, WhatsAppMessage.Status.READ]
    if mapped == WhatsAppMessage.Status.FAILED:
        errors = status.get("errors") or [{}]
        message.status, message.error = mapped, str(errors[0].get("title") or errors[0].get("code") or "failed")[:300]
    elif message.status in order and order.index(mapped) > order.index(message.status):
        message.status = mapped
    else:
        return
    message.save(update_fields=["status", "error"])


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
    url = f"https://graph.facebook.com/{settings.WHATSAPP_API_VERSION}/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
    body = {"messaging_product": "whatsapp", "recipient_type": "individual", "to": contact.wa_id, "type": "text", "text": {"body": text, "preview_url": False}}
    stored = WhatsAppMessage.objects.create(contact=contact, direction=WhatsAppMessage.Direction.OUTBOUND, text=text, status=WhatsAppMessage.Status.FAILED, run=run, sent_by=user)
    try:
        http = client or httpx.Client(timeout=10, follow_redirects=False)
        try:
            response = http.post(url, json=body, headers={"Authorization": f"Bearer {settings.WHATSAPP_ACCESS_TOKEN}"})
        finally:
            if client is None:
                http.close()
        response.raise_for_status()
        message_id = response.json()["messages"][0]["id"]
    except (httpx.HTTPError, ValueError, KeyError, IndexError) as exc:
        status = getattr(getattr(exc, "response", None), "status_code", None)
        logger.warning("whatsapp.send failed contact=%s status=%s error=%s", contact.pk, status, type(exc).__name__)
        stored.error = f"WhatsApp answered {status}." if status else "WhatsApp could not be reached."
        stored.save(update_fields=["error"])
        raise WhatsAppError(stored.error) from exc
    stored.wa_message_id, stored.status = message_id, WhatsAppMessage.Status.SENT
    stored.save(update_fields=["wa_message_id", "status"])
    contact.messages.filter(direction=WhatsAppMessage.Direction.INBOUND, answered=False, created_at__lte=stored.created_at).update(answered=True)
    return stored
