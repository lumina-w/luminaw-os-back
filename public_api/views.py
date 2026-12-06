import hmac
import hashlib
import json
import logging
from functools import wraps
from urllib.parse import urlsplit

import httpx

from django.conf import settings
from django.core.exceptions import RequestDataTooBig
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from rest_framework import serializers

from os_ui.models import Lead, Product, PublishState, Service

from .serializers import SUPPORTED_LANGS, serialize_product, serialize_service

logger = logging.getLogger(__name__)


def _queue_lead_notification(lead_id):
    if not settings.PUBLIC_LEAD_NOTIFICATION_EMAILS:
        return
    from work.tasks import notify_lead

    try:
        notify_lead.defer(lead_id=lead_id)
    except Exception:
        logger.error("lead.notification_enqueue_failed lead_id=%s", lead_id)


def _queue_lead_outreach(lead_id):
    from commercial.outreach import agent
    from commercial.tasks import lead_first_touch

    if agent() is None:
        return
    try:
        lead_first_touch.defer(lead_id=lead_id)
    except Exception:
        logger.error("lead.outreach_enqueue_failed lead_id=%s", lead_id)


class LeadSubmissionSerializer(serializers.Serializer):
    submission_id = serializers.UUIDField()
    name = serializers.CharField(max_length=200)
    email = serializers.EmailField(max_length=254)
    company = serializers.CharField(max_length=200, allow_blank=True, required=False, default="")
    phone = serializers.CharField(max_length=50, allow_blank=True, required=False, default="")
    region = serializers.CharField(max_length=100, allow_blank=True, required=False, default="")
    operation_type = serializers.ChoiceField(choices=["", "agriculture", "livestock", "mixed"], required=False, default="")
    site_count = serializers.IntegerField(min_value=1, max_value=1000000, allow_null=True, required=False, default=None)
    person_count = serializers.IntegerField(min_value=1, max_value=1000000, allow_null=True, required=False, default=None)
    records_system = serializers.CharField(max_length=200, allow_blank=True, required=False, default="")
    plan_interest = serializers.CharField(max_length=1000, allow_blank=True, required=False, default="")
    interest = serializers.ChoiceField(choices=["", "automate_process", "internal_system", "web_platform", "digital_presence", "needs_guidance"], required=False, default="")
    declared_stage = serializers.ChoiceField(choices=["", "exploring", "evaluating_vendors", "ready_to_start"], required=False, default="")
    message = serializers.CharField(max_length=5000, allow_blank=True, required=False, default="")
    source = serializers.RegexField(regex=r"^/[A-Za-z0-9._~/\-]*$", max_length=200)
    locale = serializers.ChoiceField(choices=["es", "es-CO", "en"])
    consent = serializers.BooleanField()
    bot_token = serializers.CharField(max_length=2048, trim_whitespace=False)

    def validate_email(self, value):
        return value.strip().lower()

    def validate_consent(self, value):
        if not value:
            raise serializers.ValidationError("Consent is required.")
        return value


@csrf_exempt
def public_lead(request):
    """Anonymous intake; only configured origins and verified Turnstile challenges are accepted."""
    origin = request.headers.get("Origin", "")
    origins = settings.PUBLIC_LEAD_ORIGINS
    config = origins.get(origin) if isinstance(origins, dict) else None
    try:
        parsed_origin = urlsplit(origin)
        hostname = parsed_origin.hostname
    except ValueError:
        return JsonResponse({"detail": "Origin not allowed."}, status=403)
    if (not isinstance(config, dict) or len(origin) > 255 or not hostname or parsed_origin.username or parsed_origin.password
        or parsed_origin.path or parsed_origin.query or parsed_origin.fragment
        or parsed_origin.scheme not in ({"http", "https"} if settings.DEBUG else {"https"})
        or "*" in origin or (not settings.DEBUG and (hostname.endswith(".vercel.app") or hostname in {"localhost", "127.0.0.1", "::1"}))):
        return JsonResponse({"detail": "Origin not allowed."}, status=403)

    def answer(data, status=200):
        response = JsonResponse(data, status=status)
        response["Access-Control-Allow-Origin"] = origin
        response["Vary"] = "Origin"
        response["Cache-Control"] = "no-store"
        return response

    if request.method == "OPTIONS":
        response = answer({})
        response["Access-Control-Allow-Methods"] = "POST, OPTIONS"
        response["Access-Control-Allow-Headers"] = "Content-Type"
        response["Access-Control-Max-Age"] = "600"
        return response
    if request.method != "POST":
        return answer({"detail": "Method not allowed."}, 405)
    if request.content_type != "application/json":
        return answer({"detail": "JSON required."}, 415)
    try:
        size = int(request.META.get("CONTENT_LENGTH", "0"))
        if not 0 < size <= 16384:
            return answer({"detail": "Invalid body size."}, 413)
        body = request.body
        if len(body) != size:
            return answer({"detail": "Invalid body size."}, 400)
        data = json.loads(body)
    except (ValueError, UnicodeDecodeError, RequestDataTooBig):
        return answer({"detail": "Invalid JSON."}, 400)
    if not isinstance(data, dict):
        return answer({"detail": "Invalid JSON."}, 400)
    serializer = LeadSubmissionSerializer(data=data)
    if not serializer.is_valid():
        return answer({"detail": "Invalid submission."}, 400)
    cleaned = dict(serializer.validated_data)
    token = cleaned.pop("bot_token")
    submission_id = cleaned.pop("submission_id")
    cleaned.pop("consent")
    product_slug = config.get("product")
    product = Product.objects.filter(slug=product_slug, state=PublishState.ACTIVE).first() if product_slug in {"lumina-w", "okroot", "terracore", "mikairo"} else None
    form_type, consent_version = config.get("form_type"), config.get("consent_version")
    if not product or form_type not in {"contact", "waitlist"} or not isinstance(consent_version, str) or not 0 < len(consent_version) <= 80:
        return answer({"detail": "Intake unavailable."}, 503)
    if form_type == "contact" and (product_slug != "lumina-w" or any(not cleaned[field] for field in ("company", "phone", "interest", "declared_stage"))):
        return answer({"detail": "Invalid submission."}, 400)
    if product_slug == "terracore" and (form_type != "waitlist" or any(not cleaned[field] for field in ("company", "phone", "region", "operation_type"))):
        return answer({"detail": "Invalid submission."}, 400)
    if form_type == "waitlist" and product_slug in {"okroot", "mikairo"} and any(cleaned[field] for field in ("company", "phone", "interest", "declared_stage")):
        return answer({"detail": "Invalid submission."}, 400)
    if product_slug != "terracore" and any(cleaned[field] for field in ("region", "operation_type", "site_count", "person_count", "records_system", "plan_interest")):
        return answer({"detail": "Invalid submission."}, 400)
    if form_type == "waitlist" and (product_slug not in {"okroot", "mikairo", "terracore"} or cleaned["interest"] or cleaned["declared_stage"]):
        return answer({"detail": "Invalid submission."}, 400)
    canonical = json.dumps({"origin": origin, "form_type": form_type, "consent_version": consent_version, **cleaned}, sort_keys=True, separators=(",", ":"))
    digest = hmac.new(settings.SECRET_KEY.encode(), canonical.encode(), hashlib.sha256).hexdigest()
    verify_url = settings.PUBLIC_LEAD_TURNSTILE_VERIFY_URL
    try:
        verifier = urlsplit(verify_url)
        verifier_hostname = verifier.hostname
    except ValueError:
        verifier_hostname = None
    if (not settings.PUBLIC_LEAD_TURNSTILE_SECRET or not verifier_hostname or verifier.scheme != "https"
        or verifier.username or verifier.password or verifier.query or verifier.fragment):
        return answer({"detail": "Intake unavailable."}, 503)
    existing = Lead.objects.filter(submission_id=submission_id).first()
    if existing:
        return answer({"ok": True}, 200) if hmac.compare_digest(existing.submission_hash, digest) else answer({"detail": "Submission conflict."}, 409)
    try:
        verification = httpx.post(verify_url, data={"secret": settings.PUBLIC_LEAD_TURNSTILE_SECRET, "response": token, "idempotency_key": str(submission_id)}, timeout=5, follow_redirects=False)
        verification.raise_for_status()
        result = verification.json()
    except (httpx.HTTPError, ValueError):
        return answer({"detail": "Verification unavailable."}, 503)
    if not isinstance(result, dict) or result.get("success") is not True or result.get("hostname") != hostname or result.get("action") != "lead":
        return answer({"detail": "Verification failed."}, 400)
    try:
        with transaction.atomic():
            lead = Lead.objects.create(submission_id=submission_id, submission_hash=digest, product=product, form_type=form_type, origin=origin, consent_at=timezone.now(), consent_version=consent_version, **cleaned)
            transaction.on_commit(lambda: _queue_lead_notification(lead.pk))
            transaction.on_commit(lambda: _queue_lead_outreach(lead.pk))
    except IntegrityError:
        existing = Lead.objects.filter(submission_id=submission_id).first()
        if not existing or not hmac.compare_digest(existing.submission_hash, digest):
            return answer({"detail": "Submission conflict."}, 409)
    return answer({"ok": True}, 201)


public_lead.is_public_api = True

UNSUBSCRIBE_PAGE = """<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Lúmina W</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem;line-height:1.5">{body}</body></html>"""


@csrf_exempt
@require_http_methods(["GET", "POST"])
def public_lead_unsubscribe(request):
    """Stops the sales emails to a lead. GET only asks, so a link scanner that opens it changes nothing; the button
    and one-click unsubscribe (RFC 8058) POST the signed token."""
    from django.http import HttpResponse

    from commercial import outreach

    token = request.GET.get("t", "")
    lead = outreach.lead_from_token(token)
    if lead is None:
        return HttpResponse(UNSUBSCRIBE_PAGE.format(body="<p>Este enlace no es válido.</p>"), status=404)
    if request.method == "POST":
        outreach.stop(lead, "unsubscribed")
        return HttpResponse(UNSUBSCRIBE_PAGE.format(body="<p>Listo. No volverás a recibir correos de seguimiento.</p>"))
    return HttpResponse(UNSUBSCRIBE_PAGE.format(body='<p>¿Prefieres no recibir más correos de seguimiento?</p><form method="post"><button type="submit">Sí, no escribirme más</button></form>'))


public_lead_unsubscribe.is_public_api = True


@csrf_exempt
@require_http_methods(["GET", "POST"])
def whatsapp_webhook(request):
    """Meta's WhatsApp Cloud API webhook: GET is the subscription handshake, POST carries messages and statuses
    signed with the app secret. Unsigned or unconfigured calls change nothing."""
    from django.http import HttpResponse

    from commercial import whatsapp
    from commercial.tasks import queue_whatsapp_reply

    if request.method == "GET":
        challenge = whatsapp.verify_subscription(request.GET)
        return HttpResponse(challenge, content_type="text/plain") if challenge is not None else HttpResponse(status=403)
    if not whatsapp.configured() or not whatsapp.valid_signature(request.body, request.headers.get("X-Hub-Signature-256", "")):
        return HttpResponse(status=403)
    try:
        payload = json.loads(request.body)
    except ValueError:
        return HttpResponse(status=400)
    for contact in whatsapp.receive(payload):
        contact_id = contact.pk
        transaction.on_commit(lambda contact_id=contact_id: queue_whatsapp_reply(contact_id))
    return HttpResponse(status=200)


whatsapp_webhook.is_public_api = True


def public_catalog_endpoint(view):
    """Mark a view as a read-only public catalog endpoint and enforce optional bearer token auth."""

    @require_http_methods(["GET", "HEAD"])
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        expected = getattr(settings, "PUBLIC_CATALOG_TOKEN", "")
        if expected:
            header = request.headers.get("Authorization", "")
            prefix = "Bearer "
            provided = header[len(prefix) :].strip() if header.startswith(prefix) else ""
            if not provided or not hmac.compare_digest(provided, expected):
                return JsonResponse({"detail": "Authentication required."}, status=401)
        response = view(request, *args, **kwargs)
        response["Cache-Control"] = "private, no-store" if expected else "public, max-age=300"
        return response

    wrapped.is_public_api = True
    return wrapped


def _requested_lang(request):
    lang = request.GET.get("lang", "es").strip().lower()
    return lang if lang in SUPPORTED_LANGS else "es"


def _public_products():
    return Product.objects.filter(state=PublishState.ACTIVE, is_public=True).order_by("display_order", "name")


def _public_services():
    return Service.objects.filter(state=PublishState.ACTIVE, is_public=True).order_by("display_order", "name")


@public_catalog_endpoint
def public_service_list(request):
    lang = _requested_lang(request)
    items = [serialize_service(item, lang=lang) for item in _public_services()]
    return JsonResponse({"version": "1", "lang": lang, "services": items})


@public_catalog_endpoint
def public_product_list(request):
    lang = _requested_lang(request)
    items = [serialize_product(item, lang=lang) for item in _public_products()]
    return JsonResponse({"version": "1", "lang": lang, "products": items})


@public_catalog_endpoint
def public_product_detail(request, slug):
    lang = _requested_lang(request)
    product = _public_products().filter(slug=slug).first()
    if product is None:
        return JsonResponse({"detail": "Product not found."}, status=404)
    return JsonResponse({"version": "1", "lang": lang, "product": serialize_product(product, lang=lang)})


@public_catalog_endpoint
def public_landing_payload(request):
    lang = _requested_lang(request)
    return JsonResponse(
        {
            "version": "1",
            "lang": lang,
            "services": [serialize_service(item, lang=lang) for item in _public_services()],
            "products": [serialize_product(item, lang=lang) for item in _public_products()],
        }
    )


@public_catalog_endpoint
def public_help_articles(request):
    """Published help articles of public products (and company-wide ones) for customer help centers. ?product=<slug> filters."""
    from support.models import HelpArticle

    lang = _requested_lang(request)
    articles = HelpArticle.objects.filter(published=True).filter(
        Q(product=None) | Q(product__in=_public_products())
    ).select_related("product")
    if lang != "all":
        articles = articles.filter(language=lang)
    slug = request.GET.get("product", "").strip()
    if slug:
        articles = articles.filter(product__slug=slug)
    items = [
        {"product": article.product.slug if article.product_id else None, "slug": article.slug, "language": article.language, "title": article.title, "summary": article.summary, "body": article.body, "updated_at": article.updated_at.isoformat()}
        for article in articles
    ]
    return JsonResponse({"version": "1", "lang": lang, "articles": items})
