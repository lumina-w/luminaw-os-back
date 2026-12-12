"""Validation of the producer's catalog API (`/internal/catalog/v1`, mikairo-back ADR 0016).

Each parser keeps only the properties of its contract schema (vendored in
`contract/catalog/v1`) and checks types, enums and URLs, so the replica never
holds a field the panel does not know how to show. Anything off contract
raises `ProducerError` and the sync keeps the previous replica.
"""

import re
from urllib.parse import urlsplit

from django.utils.dateparse import parse_datetime

from integrations.client import ProducerError

SCOPE_CATALOG = "catalog:read"
SCOPE_CATALOG_WRITE = "catalog:write"
MAX_ITEMS = 200
MAX_TEXT = 4000
CODE = re.compile(r"^[a-z0-9]+(?:_[a-z0-9]+)*$")
MONEY = re.compile(r"^[0-9]+\.[0-9]{2}$")
WHATSAPP = re.compile(r"^[0-9]{8,15}$")

AVAILABILITY = ("waitlist", "beta", "open", "maintenance")
FEATURE_STATUSES = ("available", "beta", "coming_soon", "deprecated")
PLAN_STATUSES = ("draft", "active", "archived")
PRICING_MODES = ("free", "paid", "waitlist", "custom")
CURRENCIES = ("COP", "USD")
INTERVALS = ("month", "year", "one_time")
LIMIT_TYPES = ("integer", "boolean", "string")
FAQ_SURFACES = ("landing", "docs")
FAQ_CATEGORIES = ("pricing", "product", "privacy", "offline", "calendar", "account")
LOCALES = ("es", "en")


def _bad(where):
    return ProducerError("invalid_response", detail=f"Bad catalog {where}."[:300])


def _object(value, where):
    if not isinstance(value, dict):
        raise _bad(where)
    return value


def _text(value, where, nullable=False, max_length=MAX_TEXT):
    if value is None and nullable:
        return None
    if not isinstance(value, str) or len(value) > max_length:
        raise _bad(where)
    return value


def _localized(value, where, nullable=False):
    if value is None and nullable:
        return None
    value = _object(value, where)
    if set(value) != set(LOCALES):
        raise _bad(where)
    return {locale: _text(value[locale], f"{where}.{locale}") for locale in LOCALES}


def _enum(value, choices, where):
    if value not in choices:
        raise _bad(where)
    return value


def _code(value, where):
    if not isinstance(value, str) or not 2 <= len(value) <= 64 or not CODE.match(value):
        raise _bad(where)
    return value


def _bool(value, where):
    if not isinstance(value, bool):
        raise _bad(where)
    return value


def _order(value, where):
    if not isinstance(value, int) or isinstance(value, bool) or value < 0:
        raise _bad(where)
    return value


def _url(value, where, nullable=False):
    """Only absolute http(s) URLs reach the replica: the panel renders them as links."""
    if value is None and nullable:
        return None
    text = _text(value, where, max_length=2000)
    parts = urlsplit(text)
    if parts.scheme not in ("http", "https") or not parts.netloc:
        raise _bad(where)
    return text


def _instant(value, where):
    if not isinstance(value, str) or parse_datetime(value) is None:
        raise _bad(where)
    return value


def _list(value, where):
    if not isinstance(value, list) or len(value) > MAX_ITEMS:
        raise _bad(where)
    return value


def items(body, where):
    """The `{items: [...]}` envelope of every catalog collection."""
    return _list(_object(body, where).get("items"), f"{where}.items")


def _value_item(value, where):
    value = _object(value, where)
    return {
        "code": _code(value.get("code"), f"{where}.code"),
        "title": _localized(value.get("title"), f"{where}.title"),
        "description": _localized(value.get("description"), f"{where}.description"),
    }


def parse_product(body, slug):
    body = _object(body, "product")
    if body.get("slug") != slug:
        raise ProducerError("product_mismatch", detail="Catalog of another product.")
    proposition = _object(body.get("value_proposition"), "value_proposition")
    announcement = body.get("announcement")
    if announcement is not None:
        announcement = _object(announcement, "announcement")
        announcement = {
            "is_active": _bool(announcement.get("is_active"), "announcement.is_active"),
            "text": _localized(announcement.get("text"), "announcement.text"),
            "cta_label": _localized(announcement.get("cta_label"), "announcement.cta_label", nullable=True),
            "cta_url": _url(announcement.get("cta_url"), "announcement.cta_url", nullable=True),
        }
    whatsapp = body.get("contact_whatsapp")
    if whatsapp is not None and (not isinstance(whatsapp, str) or not WHATSAPP.match(whatsapp)):
        raise _bad("contact_whatsapp")
    email = _text(body.get("support_email"), "support_email", max_length=254)
    if "@" not in email:
        raise _bad("support_email")
    return {
        "slug": slug,
        "name": _text(body.get("name"), "name", max_length=120),
        "availability": _enum(body.get("availability"), AVAILABILITY, "availability"),
        "waitlist_url": _url(body.get("waitlist_url"), "waitlist_url", nullable=True),
        "app_url": _url(body.get("app_url"), "app_url"),
        "docs_url": _url(body.get("docs_url"), "docs_url"),
        "support_email": email,
        "contact_whatsapp": whatsapp,
        "supported_locales": [_enum(locale, LOCALES, "supported_locales") for locale in _list(body.get("supported_locales"), "supported_locales")],
        "tagline": _localized(body.get("tagline"), "tagline"),
        "summary": _localized(body.get("summary"), "summary"),
        "value_proposition": {
            "headline": _localized(proposition.get("headline"), "value_proposition.headline"),
            "subheadline": _localized(proposition.get("subheadline"), "value_proposition.subheadline"),
            "differentiators": [_value_item(item, "value_proposition.differentiators") for item in _list(proposition.get("differentiators"), "value_proposition.differentiators")],
            "audiences": [_value_item(item, "value_proposition.audiences") for item in _list(proposition.get("audiences"), "value_proposition.audiences")],
        },
        "announcement": announcement,
        "updated_at": _instant(body.get("updated_at"), "product.updated_at"),
    }


def parse_feature(value):
    value = _object(value, "feature")
    docs_path = value.get("docs_path")
    if docs_path is not None and (not isinstance(docs_path, str) or not docs_path.startswith("/") or len(docs_path) > 300):
        raise _bad("feature.docs_path")
    return {
        "code": _code(value.get("code"), "feature.code"),
        "category": _code(value.get("category"), "feature.category"),
        "status": _enum(value.get("status"), FEATURE_STATUSES, "feature.status"),
        "is_highlighted": _bool(value.get("is_highlighted"), "feature.is_highlighted"),
        "sort_order": _order(value.get("sort_order"), "feature.sort_order"),
        "name": _localized(value.get("name"), "feature.name"),
        "summary": _localized(value.get("summary"), "feature.summary"),
        "description": _localized(value.get("description"), "feature.description"),
        "docs_path": docs_path,
        "updated_at": _instant(value.get("updated_at"), "feature.updated_at"),
    }


def _price(value):
    value = _object(value, "plan.prices")
    launch = value.get("launch_amount")
    if launch is not None and (not isinstance(launch, str) or not MONEY.match(launch)):
        raise _bad("plan.prices.launch_amount")
    amount = value.get("amount")
    if not isinstance(amount, str) or not MONEY.match(amount):
        raise _bad("plan.prices.amount")
    return {
        "currency": _enum(value.get("currency"), CURRENCIES, "plan.prices.currency"),
        "interval": _enum(value.get("interval"), INTERVALS, "plan.prices.interval"),
        "amount": amount,
        "launch_amount": launch,
    }


def _limit(value):
    value = _object(value, "plan.limits")
    kind = _enum(value.get("value_type"), LIMIT_TYPES, "plan.limits.value_type")
    raw = value.get("value")
    expected = {"integer": int, "boolean": bool, "string": str}[kind]
    if raw is not None and (type(raw) is not expected or (kind == "string" and len(raw) > 200)):
        raise _bad("plan.limits.value")
    return {
        "key": _code(value.get("key"), "plan.limits.key"),
        "value": raw,
        "value_type": kind,
        "label": _localized(value.get("label"), "plan.limits.label"),
    }


def parse_plan(value):
    value = _object(value, "plan")
    return {
        "code": _code(value.get("code"), "plan.code"),
        "status": _enum(value.get("status"), PLAN_STATUSES, "plan.status"),
        "is_featured": _bool(value.get("is_featured"), "plan.is_featured"),
        "sort_order": _order(value.get("sort_order"), "plan.sort_order"),
        "name": _localized(value.get("name"), "plan.name"),
        "description": _localized(value.get("description"), "plan.description"),
        "badge": _localized(value.get("badge"), "plan.badge", nullable=True),
        "pricing_mode": _enum(value.get("pricing_mode"), PRICING_MODES, "plan.pricing_mode"),
        "prices": [_price(item) for item in _list(value.get("prices"), "plan.prices")],
        "limits": [_limit(item) for item in _list(value.get("limits"), "plan.limits")],
        "feature_codes": [_code(code, "plan.feature_codes") for code in _list(value.get("feature_codes"), "plan.feature_codes")],
        "cta_label": _localized(value.get("cta_label"), "plan.cta_label"),
        "updated_at": _instant(value.get("updated_at"), "plan.updated_at"),
    }


def parse_faq(value):
    value = _object(value, "faq")
    surfaces = _list(value.get("surfaces"), "faq.surfaces")
    if not surfaces:
        raise _bad("faq.surfaces")
    return {
        "code": _code(value.get("code"), "faq.code"),
        "category": _enum(value.get("category"), FAQ_CATEGORIES, "faq.category"),
        "surfaces": [_enum(surface, FAQ_SURFACES, "faq.surfaces") for surface in surfaces],
        "is_published": _bool(value.get("is_published"), "faq.is_published"),
        "sort_order": _order(value.get("sort_order"), "faq.sort_order"),
        "question": _localized(value.get("question"), "faq.question"),
        "answer": _localized(value.get("answer"), "faq.answer"),
        "updated_at": _instant(value.get("updated_at"), "faq.updated_at"),
    }


def ordered(rows):
    return sorted(rows, key=lambda row: (row["sort_order"], row["code"]))


COMMERCIAL_STATUSES = ("internal", "beta", "presale", "live", "paused", "discontinued")
ENVIRONMENTS = ("prod", "stg", "dev", "local")
SURFACE_KINDS = ("landing", "app", "api", "api_docs", "docs", "storybook", "admin", "other")
PROVIDERS = ("vercel", "vps", "cloudflare", "github", "other")
REPOSITORY_ROLES = ("backend", "frontend", "landing", "docs", "design_system", "infrastructure", "other")
STACK_LAYERS = ("backend", "frontend", "landing", "docs", "design_system", "infrastructure", "tooling")
STACK_CATEGORIES = (
    "language", "framework", "library", "component_library", "database", "cache", "queue", "hosting",
    "ci", "monitoring", "analytics", "email", "payments", "design", "testing", "other",
)
LINK_KINDS = ("repository", "documentation", "design", "dashboard", "monitoring", "status", "support", "legal", "marketing", "other")
RUNTIME_KEYS = ("python", "django", "djangorestframework", "postgresql")


def _nullable(parse, value, *args):
    return None if value is None else parse(value, *args)


def _port(value, where):
    if value is None:
        return None
    if not isinstance(value, int) or isinstance(value, bool) or not 1 <= value <= 65535:
        raise _bad(where)
    return value


def _surface(value, where):
    value = _object(value, where)
    return {
        "code": _code(value.get("code"), f"{where}.code"),
        "environment": _enum(value.get("environment"), ENVIRONMENTS, f"{where}.environment"),
        "kind": _enum(value.get("kind"), SURFACE_KINDS, f"{where}.kind"),
        "label": _text(value.get("label"), f"{where}.label", max_length=120),
        "url": _url(value.get("url"), f"{where}.url"),
        "provider": _nullable(_enum, value.get("provider"), PROVIDERS, f"{where}.provider"),
        "service": _text(value.get("service"), f"{where}.service", nullable=True, max_length=120),
        "internal_port": _port(value.get("internal_port"), f"{where}.internal_port"),
        "health_url": _url(value.get("health_url"), f"{where}.health_url", nullable=True),
        "repository": _nullable(_code, value.get("repository"), f"{where}.repository"),
    }


def _repository(value, where):
    value = _object(value, where)
    return {
        "code": _code(value.get("code"), f"{where}.code"),
        "name": _text(value.get("name"), f"{where}.name", max_length=140),
        "role": _enum(value.get("role"), REPOSITORY_ROLES, f"{where}.role"),
        "url": _url(value.get("url"), f"{where}.url"),
        "default_branch": _text(value.get("default_branch"), f"{where}.default_branch", nullable=True, max_length=100),
        "description": _text(value.get("description"), f"{where}.description", nullable=True, max_length=500),
    }


def _stack_item(value, where):
    value = _object(value, where)
    return {
        "code": _code(value.get("code"), f"{where}.code"),
        "layer": _enum(value.get("layer"), STACK_LAYERS, f"{where}.layer"),
        "category": _enum(value.get("category"), STACK_CATEGORIES, f"{where}.category"),
        "name": _text(value.get("name"), f"{where}.name", max_length=120),
        "version": _text(value.get("version"), f"{where}.version", nullable=True, max_length=40),
        "url": _url(value.get("url"), f"{where}.url", nullable=True),
        "repository": _nullable(_code, value.get("repository"), f"{where}.repository"),
    }


def _client(value, where):
    value = _object(value, where)
    return {
        "name": _text(value.get("name"), f"{where}.name", max_length=160),
        "url": _url(value.get("url"), f"{where}.url", nullable=True),
        "segment": _text(value.get("segment"), f"{where}.segment", nullable=True, max_length=80),
    }


def _link(value, where):
    value = _object(value, where)
    return {
        "kind": _enum(value.get("kind"), LINK_KINDS, f"{where}.kind"),
        "label": _text(value.get("label"), f"{where}.label", max_length=120),
        "url": _url(value.get("url"), f"{where}.url"),
    }


def _rows(body, key, parse):
    return [parse(row, f"technical.{key}[{index}]") for index, row in enumerate(_list(body.get(key), f"technical.{key}"))]


def parse_technical(body):
    """The producer's commercial status and technical map (`TechnicalProfile`, mikairo-back ADR 0017)."""
    body = _object(body, "technical")
    runtime = _object(body.get("runtime"), "technical.runtime")
    launched_on = _text(body.get("launched_on"), "technical.launched_on", nullable=True, max_length=10)
    if launched_on is not None and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", launched_on):
        raise _bad("technical.launched_on")
    in_production = body.get("in_production")
    return {
        "commercial_status": _nullable(_enum, body.get("commercial_status"), COMMERCIAL_STATUSES, "technical.commercial_status"),
        "in_production": None if in_production is None else _bool(in_production, "technical.in_production"),
        "launched_on": launched_on,
        "surfaces": _rows(body, "surfaces", _surface),
        "repositories": _rows(body, "repositories", _repository),
        "stack": _rows(body, "stack", _stack_item),
        "clients": _rows(body, "clients", _client),
        "links": _rows(body, "links", _link),
        "runtime": {key: _text(runtime.get(key), f"technical.runtime.{key}", nullable=True, max_length=40) for key in RUNTIME_KEYS},
        "updated_at": _instant(body.get("updated_at"), "technical.updated_at"),
    }
