"""Integration replica, marketing, support and roadmap: fictitious data shaped like a real sync stored it.

The replica rows go through the same parsers and upserts a sync uses (`integrations.catalog`,
`integrations.sync.parse_profile`, `apply_event`, `upsert_account`), fed with producer-shaped
bodies built here, so every screen reads exactly what a pull would have left. Nothing calls a
producer, signs a token, enqueues a job or sends mail. Mikairo, the live product, gets the most.
"""
import hashlib
import json
import random
import uuid
from datetime import datetime, time, timedelta
from decimal import Decimal

from django.conf import settings
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from integrations import catalog as catalog_contract
from integrations.models import (
    ActivityDaily, AlertNotice, CommercialEvent, ExternalAccount, MetricSnapshot, ProductCatalog, ProductProfile,
    ProductSource, SyncKind, SyncRun,
)
from integrations.sync import apply_event, iso, parse_profile, upsert_account
from marketing.models import Campaign, ChannelMetric, ContentItem, Keyword, SocialAccount
from os_ui.models import Product
from product_intel.models import RoadmapItem
from support.models import (
    Cancellation, ChurnRisk, HelpArticle, Onboarding, OnboardingStep, SatisfactionResponse, SupportPolicy, Ticket, TicketMessage,
)

NAMESPACE = uuid.UUID("6f1c3a52-6a0e-4c43-9a51-2d0d8c1f0a11")
ACTIVITY_DAYS = 90
HISTORY_DAYS = 180


def _loc(es, en):
    return {"es": es, "en": en}


# Producer configurations. Plans: (code, weight among sign-ups, monthly COP price or None).
SOURCES = {
    "mikairo": {
        "name": "Mikairo", "accounts": 160, "account_type": "individual", "members": (1, 1), "enabled": True,
        "capabilities": ["accounts", "events", "activity", "plans", "subscriptions", "payments", "profile"],
        "plans": [("free", 0.62, None), ("plus", 0.28, "12900.00"), ("family", 0.10, "24900.00")],
        "countries": ["CO"] * 7 + ["MX", "EC", "PE"],
        "acquisition": [
            ("instagram", "social", "mikairo-lanzamiento-2026", 0.22), ("tiktok", "social", "mikairo-habitos-2027", 0.18),
            ("google", "organic", None, 0.2), ("google", "cpc", "mikairo-habitos-2027", 0.12), ("referral", "referral", None, 0.1),
            (None, None, None, 0.18),
        ],
        "active_share": 0.46,
        "features": [("habits", 0.92, 6.0), ("streaks", 0.71, 2.5), ("reminders", 0.64, 3.2), ("calendar_sync", 0.38, 1.1), ("offline_mode", 0.27, 0.8), ("stats", 0.43, 0.9)],
    },
    "terracore": {
        "name": "TerraCore", "accounts": 42, "account_type": "organization", "members": (2, 14), "enabled": True,
        "capabilities": ["accounts", "events", "activity", "plans", "subscriptions", "payments", "contacts", "organizations", "profile"],
        "plans": [("basico", 0.45, "89000.00"), ("profesional", 0.4, "189000.00"), ("empresarial", 0.15, None)],
        "countries": ["CO"],
        "acquisition": [
            ("events", "offline", "terracore-ferias-agro", 0.35), ("google", "organic", None, 0.25), ("linkedin", "social", "terracore-ferias-agro", 0.1),
            ("referral", "referral", None, 0.2), (None, None, None, 0.1),
        ],
        "active_share": 0.72,
        "features": [("animals", 0.88, 14.0), ("crops", 0.61, 7.5), ("production", 0.74, 9.0), ("health", 0.52, 3.0), ("finance", 0.47, 4.2), ("offline", 0.33, 2.0)],
    },
    "okroot": {
        "name": "OKroot", "accounts": 28, "account_type": "individual", "members": (1, 1), "enabled": True,
        "capabilities": ["accounts", "events", "activity", "plans", "subscriptions", "profile"],
        "plans": [("free", 0.7, None), ("premium", 0.3, "9900.00")],
        "countries": ["CO", "CO", "AR", "CL"],
        "acquisition": [("instagram", "social", "okroot-celiaquia", 0.4), ("google", "organic", None, 0.35), (None, None, None, 0.25)],
        "active_share": 0.38,
        "features": [("scanner", 0.9, 4.0), ("profiles", 0.55, 0.7), ("history", 0.41, 1.3)],
    },
    "luminaw": {
        "name": "Lumina W", "accounts": 5, "account_type": "organization", "members": (1, 3), "enabled": False,
        "capabilities": ["accounts", "events", "activity"],
        "plans": [("custom", 1.0, None)],
        "countries": ["CO"],
        "acquisition": [("linkedin", "social", "luminaw-software-medida", 0.6), (None, None, None, 0.4)],
        "active_share": 0.6,
        "features": [],
    },
}

PRODUCT_NAMES = {"mikairo": "Mikairo", "terracore": "TerraCore", "okroot": "OKroot", "luminaw": "Lúmina W"}


class Clock:
    """Deterministic randomness and the seed's notion of now."""

    def __init__(self, now):
        self.now = now
        self.today = timezone.localdate(now)
        self.rng = random.Random(20261207)

    def day_start(self, day):
        return timezone.make_aware(datetime.combine(day, time(0, 0)))

    def at(self, days_ago, hour=None):
        moment = self.now - timedelta(days=days_ago)
        if hour is not None:
            moment = moment.replace(hour=hour, minute=self.rng.randint(0, 59), second=0, microsecond=0)
        return min(moment, self.now - timedelta(minutes=5))


def _pick(rng, weighted, weight=-1):
    roll, total = rng.random(), 0.0
    for item in weighted:
        total += item[weight]
        if roll <= total:
            return item
    return weighted[-1]


def _products():
    return {slug: Product.objects.filter(name=name).first() for slug, name in PRODUCT_NAMES.items()}


# Catalog bodies, exactly as `/internal/catalog/v1` answers them.


def _feature_body(code, category, status, order, name, summary, stamp, highlighted=False):
    return {
        "code": code, "category": category, "status": status, "is_highlighted": highlighted, "sort_order": order,
        "name": name, "summary": summary, "description": _loc(f"{summary['es']} (descripcion de demostracion).", f"{summary['en']} (demo description)."),
        "docs_path": f"/features/{code.replace('_', '-')}", "updated_at": stamp,
    }


def _plan_body(code, order, name, mode, prices, limits, features, stamp, featured=False, badge=None):
    return {
        "code": code, "status": "active", "is_featured": featured, "sort_order": order, "name": name,
        "description": _loc(f"Plan {name['es']} de demostracion.", f"Demo {name['en']} plan."), "badge": badge,
        "pricing_mode": mode,
        "prices": [{"currency": currency, "interval": interval, "amount": amount, "launch_amount": launch} for currency, interval, amount, launch in prices],
        "limits": [{"key": key, "value": value, "value_type": kind, "label": label} for key, value, kind, label in limits],
        "feature_codes": features, "cta_label": _loc("Empezar", "Get started"), "updated_at": stamp,
    }


def _faq_body(code, category, order, question, answer, stamp):
    return {"code": code, "category": category, "surfaces": ["landing", "docs"], "is_published": True, "sort_order": order, "question": question, "answer": answer, "updated_at": stamp}


def _product_body(slug, name, availability, tagline, summary, stamp):
    host = f"{slug}.example.com"
    return {
        "slug": slug, "name": name, "availability": availability, "waitlist_url": f"https://{host}/lista-de-espera" if availability == "waitlist" else None,
        "app_url": f"https://app.{host}", "docs_url": f"https://docs.{host}", "support_email": f"soporte@{host}", "contact_whatsapp": "573005550100",
        "supported_locales": ["es", "en"], "tagline": tagline, "summary": summary,
        "value_proposition": {
            "headline": tagline, "subheadline": summary,
            "differentiators": [
                {"code": "offline_first", "title": _loc("Funciona sin conexion", "Works offline"), "description": _loc("Sigue trabajando sin internet.", "Keeps working without internet.")},
                {"code": "local_support", "title": _loc("Soporte local", "Local support"), "description": _loc("Equipo en Colombia.", "Team in Colombia.")},
            ],
            "audiences": [{"code": "smb", "title": _loc("Pequenas empresas", "Small businesses"), "description": _loc("Equipos de 1 a 50 personas.", "Teams of 1 to 50 people.")}],
        },
        "announcement": {"is_active": True, "text": _loc("Nueva version disponible (demo).", "New version available (demo)."), "cta_label": _loc("Ver novedades", "See what's new"), "cta_url": f"https://{host}/novedades"},
        "updated_at": stamp,
    }


def _technical_body(slug, status, launched, stamp):
    host = f"{slug}.example.com"
    return {
        "commercial_status": status, "in_production": status == "live", "launched_on": launched,
        "surfaces": [
            {"code": "landing_prod", "environment": "prod", "kind": "landing", "label": "Landing", "url": f"https://{host}", "provider": "vercel", "service": None, "internal_port": None, "health_url": None, "repository": f"{slug}_page"},
            {"code": "app_prod", "environment": "prod", "kind": "app", "label": "App", "url": f"https://app.{host}", "provider": "vercel", "service": None, "internal_port": None, "health_url": None, "repository": f"{slug}_front"},
            {"code": "api_prod", "environment": "prod", "kind": "api", "label": "API", "url": f"https://api.{host}", "provider": "vps", "service": f"{slug}-production-api", "internal_port": 8000, "health_url": f"https://api.{host}/api/v1/health/", "repository": f"{slug}_back"},
            {"code": "api_dev", "environment": "dev", "kind": "api", "label": "API dev", "url": f"https://api.dev.{host}", "provider": "vps", "service": f"{slug}-dev-api", "internal_port": 8000, "health_url": None, "repository": f"{slug}_back"},
        ],
        "repositories": [
            {"code": f"{slug}_back", "name": f"{slug}-back", "role": "backend", "url": f"https://github.com/example/{slug}-back", "default_branch": "dev", "description": "Django API (demo)."},
            {"code": f"{slug}_front", "name": f"{slug}-front", "role": "frontend", "url": f"https://github.com/example/{slug}-front", "default_branch": "dev", "description": "Web app (demo)."},
            {"code": f"{slug}_page", "name": f"{slug}-page", "role": "landing", "url": f"https://github.com/example/{slug}-page", "default_branch": "dev", "description": None},
        ],
        "stack": [
            {"code": "python", "layer": "backend", "category": "language", "name": "Python", "version": "3.13", "url": "https://www.python.org", "repository": f"{slug}_back"},
            {"code": "django", "layer": "backend", "category": "framework", "name": "Django", "version": "5.2", "url": "https://www.djangoproject.com", "repository": f"{slug}_back"},
            {"code": "postgresql", "layer": "backend", "category": "database", "name": "PostgreSQL", "version": "17", "url": None, "repository": f"{slug}_back"},
            {"code": "react", "layer": "frontend", "category": "framework", "name": "React", "version": "19", "url": "https://react.dev", "repository": f"{slug}_front"},
        ],
        "clients": [{"name": "Cliente piloto (demo)", "url": None, "segment": "smb"}],
        "links": [{"kind": "documentation", "label": "Docs", "url": f"https://docs.{host}"}, {"kind": "status", "label": "Status", "url": f"https://status.{host}"}],
        "runtime": {"python": "3.13", "django": "5.2", "djangorestframework": "3.16", "postgresql": "17"},
        "updated_at": stamp,
    }


def _catalog_bodies(slug, stamp):
    if slug == "mikairo":
        product = _product_body(slug, "Mikairo", "open", _loc("Tus habitos, todos los dias", "Your habits, every day"), _loc("Seguimiento de habitos con calendario y modo sin conexion.", "Habit tracking with calendar and offline mode."), stamp)
        features = [
            _feature_body("habits", "core", "available", 1, _loc("Habitos", "Habits"), _loc("Crea y marca habitos diarios.", "Create and check daily habits."), stamp, True),
            _feature_body("streaks", "core", "available", 2, _loc("Rachas", "Streaks"), _loc("Mide tus rachas.", "Track your streaks."), stamp, True),
            _feature_body("reminders", "core", "available", 3, _loc("Recordatorios", "Reminders"), _loc("Avisos a la hora justa.", "Nudges at the right time."), stamp),
            _feature_body("calendar_sync", "integrations", "beta", 4, _loc("Calendario", "Calendar sync"), _loc("Sincroniza con tu calendario.", "Sync with your calendar."), stamp),
            _feature_body("offline_mode", "core", "available", 5, _loc("Sin conexion", "Offline mode"), _loc("Usa la app sin internet.", "Use the app offline."), stamp),
            _feature_body("stats", "insights", "available", 6, _loc("Estadisticas", "Statistics"), _loc("Graficas de progreso.", "Progress charts."), stamp),
            _feature_body("ai_coach", "insights", "coming_soon", 7, _loc("Coach IA", "AI coach"), _loc("Sugerencias personalizadas.", "Personal suggestions."), stamp),
        ]
        plans = [
            _plan_body("free", 1, _loc("Gratis", "Free"), "free", [], [("max_habits", 5, "integer", _loc("Habitos", "Habits"))], ["habits", "streaks", "offline_mode"], stamp),
            _plan_body("plus", 2, _loc("Plus", "Plus"), "paid", [("COP", "month", "12900.00", "9900.00"), ("COP", "year", "119000.00", None), ("USD", "month", "3.50", None)],
                       [("max_habits", None, "integer", _loc("Habitos", "Habits")), ("calendar", True, "boolean", _loc("Calendario", "Calendar"))],
                       ["habits", "streaks", "reminders", "calendar_sync", "offline_mode", "stats"], stamp, True, _loc("Mas popular", "Most popular")),
            _plan_body("family", 3, _loc("Familia", "Family"), "paid", [("COP", "month", "24900.00", None)], [("members", 5, "integer", _loc("Personas", "People"))],
                       ["habits", "streaks", "reminders", "calendar_sync", "offline_mode", "stats"], stamp),
        ]
        faqs = [
            _faq_body("offline_use", "offline", 1, _loc("Funciona sin internet?", "Does it work offline?"), _loc("Si, sincroniza al volver la conexion.", "Yes, it syncs when you are back online."), stamp),
            _faq_body("cancel_plan", "pricing", 2, _loc("Puedo cancelar cuando quiera?", "Can I cancel anytime?"), _loc("Si, sin permanencia.", "Yes, no commitment."), stamp),
            _faq_body("calendar_google", "calendar", 3, _loc("Que calendarios soporta?", "Which calendars?"), _loc("Google y Outlook (beta).", "Google and Outlook (beta)."), stamp),
        ]
        return product, features, plans, faqs, _technical_body(slug, "live", "2026-07-15", stamp)
    if slug == "terracore":
        product = _product_body(slug, "TerraCore", "open", _loc("Tu finca, en orden", "Your farm, in order"), _loc("Animales, cultivos, produccion y finanzas, tambien sin conexion.", "Animals, crops, production and finance, offline too."), stamp)
        features = [
            _feature_body("animals", "livestock", "available", 1, _loc("Animales", "Animals"), _loc("Inventario y genealogia.", "Inventory and lineage."), stamp, True),
            _feature_body("crops", "agriculture", "available", 2, _loc("Cultivos", "Crops"), _loc("Lotes y labores.", "Plots and tasks."), stamp),
            _feature_body("production", "operations", "available", 3, _loc("Produccion", "Production"), _loc("Leche, carne y cosechas.", "Milk, meat and harvests."), stamp, True),
            _feature_body("health", "livestock", "available", 4, _loc("Sanidad", "Health"), _loc("Vacunas y tratamientos.", "Vaccines and treatments."), stamp),
            _feature_body("finance", "operations", "beta", 5, _loc("Finanzas", "Finance"), _loc("Ingresos y gastos por finca.", "Income and costs per farm."), stamp),
            _feature_body("offline", "platform", "available", 6, _loc("Sin conexion", "Offline"), _loc("Trabajo en campo sin senal.", "Field work without signal."), stamp),
        ]
        plans = [
            _plan_body("basico", 1, _loc("Basico", "Basic"), "paid", [("COP", "month", "89000.00", None), ("COP", "year", "890000.00", None)], [("sites", 1, "integer", _loc("Fincas", "Farms"))], ["animals", "health", "offline"], stamp),
            _plan_body("profesional", 2, _loc("Profesional", "Professional"), "paid", [("COP", "month", "189000.00", None)], [("sites", 5, "integer", _loc("Fincas", "Farms"))],
                       ["animals", "crops", "production", "health", "finance", "offline"], stamp, True, _loc("Recomendado", "Recommended")),
            _plan_body("empresarial", 3, _loc("Empresarial", "Enterprise"), "custom", [], [("sites", None, "integer", _loc("Fincas", "Farms"))], ["animals", "crops", "production", "health", "finance", "offline"], stamp),
        ]
        faqs = [_faq_body("pricing_sites", "pricing", 1, _loc("Como se cobra?", "How is it priced?"), _loc("Por numero de fincas.", "By number of farms."), stamp)]
        return product, features, plans, faqs, _technical_body(slug, "beta", "2026-03-01", stamp)
    product = _product_body(slug, "OKroot", "beta", _loc("Come tranquilo", "Eat with confidence"), _loc("Escanea etiquetas segun tu perfil de salud.", "Scan labels for your health profile."), stamp)
    features = [
        _feature_body("scanner", "core", "available", 1, _loc("Escaner", "Scanner"), _loc("Lee etiquetas de alimentos.", "Reads food labels."), stamp, True),
        _feature_body("profiles", "core", "beta", 2, _loc("Perfiles", "Profiles"), _loc("Celiaquia, diabetes, lactosa.", "Celiac, diabetes, lactose."), stamp),
        _feature_body("history", "core", "available", 3, _loc("Historial", "History"), _loc("Productos escaneados.", "Scanned products."), stamp),
    ]
    plans = [
        _plan_body("free", 1, _loc("Gratis", "Free"), "free", [], [("scans_per_day", 10, "integer", _loc("Escaneos al dia", "Scans per day"))], ["scanner", "history"], stamp),
        _plan_body("premium", 2, _loc("Premium", "Premium"), "paid", [("COP", "month", "9900.00", None)], [("scans_per_day", None, "integer", _loc("Escaneos al dia", "Scans per day"))], ["scanner", "profiles", "history"], stamp, True),
    ]
    faqs = [_faq_body("privacy_data", "privacy", 1, _loc("Que datos guardan?", "What data do you keep?"), _loc("Solo tu perfil y el historial.", "Only your profile and history."), stamp)]
    return product, features, plans, faqs, _technical_body(slug, "presale", None, stamp)


def _store_catalog(source, stamp):
    product, features, plans, faqs, technical = _catalog_bodies(source.slug, stamp)
    product = catalog_contract.parse_product(product, source.slug)
    features = catalog_contract.ordered(catalog_contract.parse_feature(row) for row in features)
    plans = catalog_contract.ordered(catalog_contract.parse_plan(row) for row in plans)
    faqs = catalog_contract.ordered(catalog_contract.parse_faq(row) for row in faqs)
    technical = catalog_contract.parse_technical(technical)
    ProductCatalog.objects.create(
        source=source, product=product, features=features, plans=plans, faqs=faqs, technical=technical, updated_at=parse_datetime(stamp),
    )


def _store_profile(source, clock):
    host = f"{source.slug}.example.com"
    status = {"mikairo": "live", "terracore": "beta", "okroot": "presale", "luminaw": "internal"}[source.slug]
    body = {
        "product": source.slug, "display_name": SOURCES[source.slug]["name"],
        "summary": f"{SOURCES[source.slug]['name']}: datos de demostracion del perfil comercial.",
        "value_proposition": "Propuesta de valor ficticia para el entorno local.", "commercial_status": status,
        "in_production": status == "live", "launched_on": "2026-07-15" if status == "live" else None,
        "environments": [
            {"name": "prod", "app_url": f"https://app.{host}", "docs_url": f"https://docs.{host}", "api_url": f"https://api.{host}"},
            {"name": "dev", "app_url": f"https://app.dev.{host}", "docs_url": None, "api_url": f"https://api.dev.{host}"},
        ],
        "clients": [{"name": "Cliente piloto (demo)", "url": None, "segment": "smb"}],
        "links": [{"kind": "repository", "label": "Backend", "url": f"https://github.com/example/{source.slug}-back"}, {"kind": "support", "label": "Soporte", "url": f"https://{host}/soporte"}],
        "generated_at": iso(clock.now - timedelta(hours=2)),
    }
    ProductProfile.objects.create(source=source, **parse_profile(source, body))


# Accounts and their outbox, as the producer would have emitted them.


def _account_body(external_id, cfg, created, updated, state):
    return {
        "id": external_id, "account_type": cfg["account_type"], "status": state["status"], "created_at": iso(created), "updated_at": iso(updated),
        "deleted_at": iso(state.get("deleted_at")), "erased": False, "country": state["country"], "members_count": state["members"],
        "current_plan_code": state["plan"], "current_subscription_status": state["subscription"], "acquisition": state["acquisition"],
        "contact": None, "display_name": None,
    }


def _subscription_body(sub_id, account_id, plan, status, price, started, at, previous=None, canceled=None, ended=None, cancel_at_end=False):
    period_start = at - timedelta(days=(at - started).days % 30)
    body = {
        "id": sub_id, "account_id": account_id, "plan_code": plan, "status": status, "billing_source": "provider", "cancel_at_period_end": cancel_at_end,
        "trial_start": iso(started), "trial_end": iso(started + timedelta(days=14)), "current_period_start": iso(period_start),
        "current_period_end": iso(period_start + timedelta(days=30)), "started_at": iso(started), "canceled_at": iso(canceled), "ended_at": iso(ended),
        "price": {"amount_minor": int(Decimal(price) * 100), "currency": "COP"} if price else None,
        "billing_interval": "month" if price else None, "interval_count": 1 if price else None, "updated_at": iso(at),
    }
    if previous:
        body["previous"] = previous
    return body


def _simulate_account(clock, slug, cfg, index):
    """One account's history: its events and the final snapshot."""
    rng = clock.rng
    external_id = f"{slug[:3]}_{uuid.uuid5(NAMESPACE, f'{slug}:{index}').hex[:16]}"
    days_ago = int(HISTORY_DAYS * rng.random() ** 1.25)
    created = clock.at(days_ago, hour=rng.randint(6, 22))
    source_name, medium, campaign, _ = _pick(rng, cfg["acquisition"])
    acquisition = None if source_name is None else {"source": source_name, "medium": medium, "campaign": campaign, "captured_at": iso(created)}
    plan, _, price = _pick(rng, cfg["plans"], weight=1)
    low, high = cfg["members"]
    state = {
        "status": "active", "country": rng.choice(cfg["countries"]), "members": rng.randint(low, high), "plan": plan,
        "subscription": "free" if price is None and plan == "free" else "trialing", "acquisition": acquisition,
    }
    events = [(created, "account.created", "", _account_body(external_id, cfg, created, created, state))]
    last = created
    sub_id = f"sub_{external_id[4:]}"
    paid_plans = [item for item in cfg["plans"] if item[2]]

    # A free account sometimes upgrades to a paid plan.
    if plan == "free" and paid_plans and rng.random() < 0.18 and days_ago > 10:
        upgrade_at = created + timedelta(days=rng.randint(3, max(days_ago - 3, 4)))
        if upgrade_at < clock.now:
            new_plan, _, new_price = _pick(rng, [(p, w / sum(x[1] for x in paid_plans), pr) for p, w, pr in paid_plans], weight=1)
            events.append((upgrade_at, "subscription.plan_changed", sub_id, _subscription_body(sub_id, external_id, new_plan, "active", new_price, upgrade_at, upgrade_at, previous={"plan_code": "free"})))
            plan, price, state["plan"], state["subscription"], last = new_plan, new_price, new_plan, "active", upgrade_at
    elif plan != "free":
        started = created
        events.append((created + timedelta(minutes=2), "subscription.trial_started", sub_id, _subscription_body(sub_id, external_id, plan, "trialing", price, started, created + timedelta(minutes=2))))
        if days_ago >= 14:
            activated = created + timedelta(days=14)
            events.append((activated, "subscription.activated", sub_id, _subscription_body(sub_id, external_id, plan, "active", price, started, activated, previous={"status": "trialing"})))
            state["subscription"], last = "active", activated
        else:
            last = created + timedelta(minutes=2)

    if state["subscription"] == "active" and days_ago > 30:
        roll = rng.random()
        change_at = last + timedelta(days=rng.randint(5, max((clock.now - last).days - 1, 6)))
        change_at = min(change_at, clock.now - timedelta(hours=3))
        if roll < 0.13:
            if rng.random() < 0.4:
                events.append((change_at, "subscription.cancellation_scheduled", sub_id, _subscription_body(sub_id, external_id, plan, "active", price, created, change_at, cancel_at_end=True)))
                ended = change_at + timedelta(days=rng.randint(1, 20))
                if ended < clock.now:
                    events.append((ended, "subscription.canceled", sub_id, _subscription_body(sub_id, external_id, plan, "canceled", price, created, ended, previous={"status": "active"}, canceled=change_at, ended=ended)))
                    state["subscription"], last = "canceled", ended
                else:
                    last = change_at
            else:
                events.append((change_at, "subscription.canceled", sub_id, _subscription_body(sub_id, external_id, plan, "canceled", price, created, change_at, previous={"status": "active"}, canceled=change_at, ended=change_at)))
                state["subscription"], last = "canceled", change_at
                if rng.random() < 0.3 and (clock.now - change_at).days > 4:
                    back = change_at + timedelta(days=rng.randint(2, (clock.now - change_at).days - 1))
                    events.append((back, "subscription.reactivated", sub_id, _subscription_body(sub_id, external_id, plan, "active", price, back, back, previous={"status": "canceled"})))
                    state["subscription"], last = "active", back
        elif roll < 0.17:
            events.append((change_at, "subscription.expired", sub_id, _subscription_body(sub_id, external_id, plan, "expired", price, created, change_at, previous={"status": "active"}, ended=change_at)))
            state["subscription"], last = "expired", change_at
        elif roll < 0.23:
            events.append((change_at, "subscription.past_due", sub_id, _subscription_body(sub_id, external_id, plan, "past_due", price, created, change_at, previous={"status": "active"})))
            state["subscription"], last = "past_due", change_at
        elif roll < 0.33 and len(paid_plans) > 1:
            higher = next((p for p, _, pr in paid_plans if p != plan and pr and Decimal(pr) > Decimal(price or "0")), None)
            if higher:
                new_price = next(pr for p, _, pr in paid_plans if p == higher)
                events.append((change_at, "subscription.plan_changed", sub_id, _subscription_body(sub_id, external_id, higher, "active", new_price, created, change_at, previous={"plan_code": plan})))
                plan, price, state["plan"], last = higher, new_price, higher, change_at

    # Monthly payments of the last three months for paying accounts of a billing producer.
    if price and "payments" in cfg["capabilities"]:
        paid_from = created + timedelta(days=14)
        pay_at = paid_from
        number = 0
        while pay_at < clock.now:
            if (clock.now - pay_at).days <= 92 and state["subscription"] in ("active", "past_due", "canceled") and pay_at <= last + timedelta(days=31):
                number += 1
                pay_id = f"pay_{external_id[4:]}_{number}"
                events.append((pay_at, "payment.succeeded", pay_id, {
                    "id": pay_id, "account_id": external_id, "subscription_id": sub_id, "status": "succeeded", "amount_minor": int(Decimal(price) * 100),
                    "currency": "COP", "provider": "wompi", "created_at": iso(pay_at), "updated_at": iso(pay_at),
                }))
            pay_at += timedelta(days=30)

    roll = rng.random()
    if roll < 0.03 and days_ago > 20:
        state["status"], last = "suspended", min(last + timedelta(days=3), clock.now - timedelta(hours=1))
    elif roll < 0.05 and days_ago > 20:
        deleted = min(last + timedelta(days=5), clock.now - timedelta(hours=1))
        state["status"], state["deleted_at"], last = "deleted", deleted, deleted
    final_type = "account.deleted" if state["status"] == "deleted" else "account.updated"
    if last > created:
        events.append((last, final_type, "", _account_body(external_id, cfg, created, last, state)))
    return external_id, created, state, events


def _replicate_source(source, clock):
    cfg = SOURCES[source.slug]
    timeline, accounts = [], []
    for index in range(cfg["accounts"]):
        external_id, created, state, events = _simulate_account(clock, source.slug, cfg, index)
        accounts.append((external_id, created, state))
        timeline.extend((at, external_id, kind, subject, data) for at, kind, subject, data in events)
    if source.slug == "mikairo":
        # One person asked for erasure: the producer emits a tombstone and the replica keeps pseudonymous facts.
        erased_id = accounts[3][0]
        timeline.append((clock.now - timedelta(days=6), erased_id, "account.erased", "", {}))
    timeline.sort(key=lambda row: (row[0], row[1]))
    sequence = 1000
    for at, external_id, kind, subject, data in timeline:
        sequence += 1
        apply_event(source, {
            "event_id": str(uuid.uuid5(NAMESPACE, f"{source.slug}:event:{sequence}")), "sequence": str(sequence), "type": kind,
            "occurred_at": iso(at), "account_id": external_id, "subject_id": subject or None, "data": data,
        })
    seen = clock.now - timedelta(hours=5)
    ExternalAccount.objects.filter(source=source).update(last_seen_at=seen)
    watermark = ExternalAccount.objects.filter(source=source).order_by("-source_updated_at").values_list("source_updated_at", flat=True).first()
    ProductSource.objects.filter(pk=source.pk).update(event_cursor=str(sequence), accounts_watermark=watermark)
    return accounts


def _activity(source, clock, accounts):
    cfg = SOURCES[source.slug]
    rng = clock.rng
    last_day = clock.today - timedelta(days=1)
    rows = []
    for offset in range(ACTIVITY_DAYS - 1, -1, -1):
        day = last_day - timedelta(days=offset)
        live = [(created, state) for _, created, state in accounts if timezone.localdate(created) <= day and not (state.get("deleted_at") and timezone.localdate(state["deleted_at"]) <= day)]
        registered = sum(state["members"] for _, state in live)
        new = sum(state["members"] for created, state in live if timezone.localdate(created) == day)
        share = min(cfg["active_share"] + rng.uniform(-0.04, 0.04), 0.95)
        weekend = 0.7 if day.weekday() >= 5 else 1.0
        mau = round(registered * share)
        wau = round(mau * rng.uniform(0.62, 0.72))
        dau = max(round(mau * rng.uniform(0.28, 0.36) * weekend), 1 if mau else 0)
        active_accounts = round(len(live) * share)
        features = [
            {"key": key, "active_accounts_30d": round(active_accounts * min(adoption + rng.uniform(-0.03, 0.03), 1.0)), "events_1d": round(dau * per_user * rng.uniform(0.8, 1.2))}
            for key, adoption, per_user in cfg["features"]
        ]
        rows.append(ActivityDaily(
            source=source, date=day, registered_users=registered, new_users=new, active_users_1d=dau, active_users_7d=wau,
            active_users_30d=mau, active_accounts_30d=active_accounts, features=features,
        ))
    ActivityDaily.objects.bulk_create(rows)
    ProductSource.objects.filter(pk=source.pk).update(activity_through=last_day)
    return rows


def _metrics(source, rows, accounts):
    registered = ExternalAccount.objects.filter(source=source, erased=False).exclude(status="deleted").count()
    snapshots = []
    for row in rows[-30:]:
        inputs = {"date": row.date, "dau": row.active_users_1d, "wau": row.active_users_7d, "mau": row.active_users_30d, "new": row.new_users}
        digest = hashlib.sha256(json.dumps(inputs, sort_keys=True, default=str).encode()).hexdigest()
        stickiness = (Decimal(row.active_users_1d) / row.active_users_30d).quantize(Decimal("0.000001")) if row.active_users_30d else Decimal(0)
        for metric, value in [
            ("daily_active_users", row.active_users_1d), ("weekly_active_users", row.active_users_7d), ("monthly_active_users", row.active_users_30d),
            ("new_users", row.new_users), ("stickiness_dau_mau", stickiness),
        ]:
            snapshots.append(MetricSnapshot(source=source, metric=metric, date=row.date, value=Decimal(value), definition_version=1, inputs_hash=digest))
    if rows:
        digest = hashlib.sha256(json.dumps({"registered": registered}, sort_keys=True).encode()).hexdigest()
        snapshots.append(MetricSnapshot(source=source, metric="registered_accounts", date=rows[-1].date + timedelta(days=1), value=Decimal(registered), definition_version=1, inputs_hash=digest))
    MetricSnapshot.objects.bulk_create(snapshots)


def _runs(source, clock, stale=False, failing=False):
    """A few days of scheduler history: events every few minutes, hourly incrementals, a daily full."""
    plan = []
    latest_events = 45 if stale else 3
    for minutes in range(latest_events, 60 * 6, 20):
        plan.append((SyncKind.EVENTS, minutes, 1, 0, 0))
    for hours in range(1, 48, 4):
        plan.append((SyncKind.INCREMENTAL, hours * 60 + 7, 1, 0, 0))
    for days in range(0, 3):
        plan.append((SyncKind.FULL, days * 1440 + 300, 1, 0, 0))
        plan.append((SyncKind.META, days * 1440 + 302, 1, 0, 0))
        plan.append((SyncKind.ACTIVITY, days * 1440 + 360, 1, 0, 0))
        plan.append((SyncKind.METRICS, days * 1440 + 365, 1, 0, 0))
    if source.supports("profile"):
        plan.append((SyncKind.PROFILE, 120, 1, 0, 0))
    if source.catalog_base_url:
        plan.append((SyncKind.CATALOG, 125, 4, 0, 0))
    if failing:
        plan.append((SyncKind.EVENTS, 25, 0, 1, 2))
    accounts = ExternalAccount.objects.filter(source=source).count()
    for kind, minutes_ago, pages, failed, retries in plan:
        started = clock.now - timedelta(minutes=minutes_ago)
        records = {SyncKind.FULL: accounts, SyncKind.INCREMENTAL: clock.rng.randint(0, 6), SyncKind.EVENTS: clock.rng.randint(0, 9), SyncKind.ACTIVITY: 7, SyncKind.METRICS: 6}.get(kind, 1)
        run = SyncRun.objects.create(
            source=source, kind=kind, status=SyncRun.Status.FAILED if failed else SyncRun.Status.SUCCEEDED, pages=pages if not failed else 0,
            records=0 if failed else records, created=0, updated=0 if failed else min(records, 2), skipped=0 if failed else max(records - 2, 0),
            retries=retries, drift_count=1 if kind == SyncKind.FULL and minutes_ago > 1440 and source.slug == "terracore" else 0,
            error_code="timeout" if failed else "", detail="Producer did not answer within 10 s (demo)." if failed else "",
        )
        SyncRun.objects.filter(pk=run.pk).update(started_at=started, finished_at=started + timedelta(seconds=clock.rng.randint(1, 40)))


def _seed_integrations(ctx, clock, products):
    result = {}
    for slug, cfg in SOURCES.items():
        product = products.get(slug)
        source = ProductSource.objects.create(
            slug=slug, name=cfg["name"], product=product, base_url=f"https://api.{slug}.example.com/internal/commercial/v1",
            catalog_base_url="" if slug == "luminaw" else f"https://api.{slug}.example.com/internal/catalog/v1",
            enabled=cfg["enabled"], environment=getattr(settings, "INTEGRATIONS_ENVIRONMENT", "dev"), contract_version="1.1.0",
            capabilities=cfg["capabilities"], reporting_timezone="America/Bogota", meta_checked_at=clock.now - timedelta(minutes=4),
            consecutive_failures=1 if slug == "okroot" else 0,
        )
        accounts = _replicate_source(source, clock)
        source.refresh_from_db()
        rows = _activity(source, clock, accounts)
        _metrics(source, rows, accounts)
        if source.supports("profile"):
            _store_profile(source, clock)
        if source.catalog_base_url:
            _store_catalog(source, iso(clock.now - timedelta(days=3)))
        _runs(source, clock, stale=slug == "okroot", failing=slug == "okroot")
        result[slug] = source

    for slug, kind, days, message in [
        ("terracore", AlertNotice.Kind.DRIFT, 2, "drift=1 accounts=42"),
        ("okroot", AlertNotice.Kind.STALE, 0, "No successful event pull for 45 minutes."),
        ("okroot", AlertNotice.Kind.CIRCUIT_OPEN, 9, "failures=5; paused for 30 minutes."),
        ("luminaw", AlertNotice.Kind.DESTINATION, 20, "Host api.luminaw.example.com is not in INTEGRATIONS_ALLOWED_HOSTS."),
    ]:
        AlertNotice.objects.create(source=result[slug], kind=kind, last_sent_at=clock.now - timedelta(days=days, minutes=10), message=message)

    # Two B2B accounts linked by hand to their CRM clients.
    for account, client in zip(ExternalAccount.objects.filter(source=result["terracore"], erased=False).order_by("source_created_at")[:3], ctx.clients):
        account.client = client
        account.save(update_fields=["client"])
    return result


# Marketing.

CAMPAIGNS = [
    ("Lanzamiento Mikairo", "mikairo", "mikairo-lanzamiento-2026", "finished", 170, 110, ["instagram", "tiktok", "email"], "8000000", "Llevar la primera ola de usuarios a Mikairo."),
    ("Habitos 2027", "mikairo", "mikairo-habitos-2027", "active", 45, -40, ["tiktok", "search_ads", "instagram"], "12000000", "Crecer suscripciones Plus en la temporada de propositos."),
    ("Ferias agro", "terracore", "terracore-ferias-agro", "active", 120, -20, ["events", "linkedin"], "15000000", "Demos de TerraCore en ferias ganaderas."),
    ("Celiaquia segura", "okroot", "okroot-celiaquia", "paused", 90, -30, ["instagram"], "3000000", "Comunidad celiaca en Instagram."),
    ("Software a la medida", "luminaw", "luminaw-software-medida", "planned", -10, -100, ["linkedin", "blog"], "4000000", "Leads B2B para desarrollo a la medida."),
]


def _seed_marketing(ctx, clock, products):
    owner, rng = ctx.people.get("sales") or ctx.owner, clock.rng
    campaigns = []
    for name, slug, utm, status, start_ago, end_ago, channels, budget, objective in CAMPAIGNS:
        campaigns.append(Campaign.objects.create(
            name=f"{name} (demo)", product=products.get(slug), objective=objective, channels=channels, status=status,
            starts_on=clock.today - timedelta(days=start_ago), ends_on=clock.today - timedelta(days=end_ago), budget=Decimal(budget),
            utm_campaign=utm, owner=owner,
        ))
    socials = [
        SocialAccount.objects.create(channel="instagram", handle="@mikairo.demo", product=products.get("mikairo"), profile_url="https://instagram.com/mikairo.demo"),
        SocialAccount.objects.create(channel="tiktok", handle="@mikairo.demo", product=products.get("mikairo"), profile_url="https://tiktok.com/@mikairo.demo"),
        SocialAccount.objects.create(channel="linkedin", handle="luminaw-demo", product=products.get("luminaw"), profile_url="https://linkedin.com/company/luminaw-demo"),
        SocialAccount.objects.create(channel="facebook", handle="terracore.demo", product=products.get("terracore"), profile_url="https://facebook.com/terracore.demo"),
        SocialAccount.objects.create(channel="instagram", handle="@okroot.demo", product=products.get("okroot"), profile_url="https://instagram.com/okroot.demo", active=False),
    ]
    items = [
        ("idea", campaigns[1], socials[1], "tiktok", "post", "Reto de 21 dias", None),
        ("idea", None, None, "blog", "article", "Como crear habitos que duran", None),
        ("draft", campaigns[1], socials[0], "instagram", "post", "Carrusel: 5 habitos de manana", 4),
        ("draft", campaigns[2], None, "blog", "article", "Trazabilidad ganadera sin internet", 9),
        ("in_review", campaigns[1], socials[0], "instagram", "post", "Plus con 23% de descuento", 2),
        ("in_review", campaigns[2], socials[3], "facebook", "post", "Nos vemos en la feria de Monteria", 6),
        ("approved", campaigns[1], socials[1], "tiktok", "video", "Mi racha de 100 dias", 1),
        ("approved", None, None, "email", "email", "Boletin de diciembre", 3),
        ("published", campaigns[0], socials[0], "instagram", "post", "Mikairo ya esta disponible", -150),
        ("published", campaigns[0], None, "blog", "article", "Por que construimos Mikairo", -140),
        ("published", campaigns[2], socials[3], "facebook", "post", "TerraCore en Agroexpo", -60),
        ("failed", campaigns[3], socials[4], "instagram", "post", "Etiquetas sin gluten: guia rapida", -12),
        ("rejected", campaigns[1], socials[1], "tiktok", "video", "Antes y despues extremo", None),
    ]
    for index, (status, campaign, social, channel, kind, title, days) in enumerate(items):
        when = None if days is None else clock.now + timedelta(days=days, hours=index)
        approved = status in ("approved", "published", "failed")
        ContentItem.objects.create(
            campaign=campaign, product=campaign.product if campaign else products.get("mikairo"), channel=channel, kind=kind, social_account=social,
            title=f"{title} (demo)", brief="Publico: personas que quieren mejorar su rutina. CTA: descargar la app.",
            body="" if status == "idea" else f"Texto de demostracion para {title.lower()}.", keyword="crear habitos" if kind == "article" else "",
            scheduled_for=when, status=status, drafted_by_agent=index % 3 == 0, approved_by=ctx.owner if approved else None,
            approved_at=(when - timedelta(days=1)) if approved and when else None,
            review_note="Promesa exagerada, no cumple la guia de marca." if status == "rejected" else "",
            published_at=when if status == "published" else None, published_url=f"https://example.com/post/{index}" if status == "published" else "",
            external_id=f"demo-{index}" if status == "published" else "", publish_error="Token de la red vencido (demo)." if status == "failed" else "",
            created_by=owner,
        )
    metrics = []
    for campaign in campaigns:
        if campaign.status == "planned":
            continue
        end = min(campaign.ends_on or clock.today, clock.today - timedelta(days=1))
        start = max(campaign.starts_on, clock.today - timedelta(days=60))
        day = start
        while day <= end:
            for channel in campaign.channels:
                impressions = rng.randint(800, 6000)
                clicks = int(impressions * rng.uniform(0.01, 0.04))
                paid = channel in ("search_ads", "social_ads", "tiktok", "instagram")
                metrics.append(ChannelMetric(
                    date=day, channel=channel, campaign=campaign, product=campaign.product, impressions=impressions, clicks=clicks,
                    leads=int(clicks * rng.uniform(0.02, 0.1)), conversions=int(clicks * rng.uniform(0.0, 0.04)),
                    spend=Decimal(rng.randint(40000, 180000)) if paid else Decimal(0),
                ))
            day += timedelta(days=1)
    for offset in range(1, 61):
        day = clock.today - timedelta(days=offset)
        clicks = rng.randint(30, 160)
        metrics.append(ChannelMetric(date=day, channel="seo", impressions=clicks * rng.randint(15, 30), clicks=clicks, leads=rng.randint(0, 4), conversions=rng.randint(0, 2)))
    ChannelMetric.objects.bulk_create(metrics)
    for slug, keyword, language, searches, position, previous in [
        ("mikairo", "app para crear habitos", "es", 2400, 8, 14), ("mikairo", "habit tracker offline", "en", 5400, 23, 31),
        ("mikairo", "seguimiento de habitos", "es", 1900, 4, 5), ("terracore", "software ganadero", "es", 1300, 6, 9),
        ("terracore", "app para fincas sin internet", "es", 320, 2, 3), ("okroot", "escaner sin gluten", "es", 880, 12, 11),
        ("okroot", "productos para celiacos colombia", "es", 1600, None, 88), ("luminaw", "desarrollo de software a la medida bogota", "es", 720, 17, 25),
    ]:
        Keyword.objects.create(
            product=products.get(slug), keyword=keyword, language=language, target_url=f"https://{slug}.example.com/", monthly_searches=searches,
            position=position, previous_position=previous, checked_on=clock.today - timedelta(days=2),
        )


# Support.


def _seed_support(ctx, clock, products, sources):
    rng = clock.rng
    agent = ctx.people.get("success") or ctx.owner
    policy = SupportPolicy.objects.create()
    mikairo_accounts = list(ExternalAccount.objects.filter(source=sources["mikairo"], erased=False).order_by("source_created_at"))
    terracore_accounts = list(ExternalAccount.objects.filter(source=sources["terracore"], erased=False).order_by("source_created_at"))
    tickets_spec = [
        ("critical", "open", "incident", "mikairo", "La app no sincroniza desde esta manana", 0.2, False),
        ("critical", "resolved", "incident", "terracore", "Error 500 al registrar ordeno", 9, True),
        ("high", "new", "bug", "mikairo", "Los recordatorios llegan dos veces", 0.4, False),
        ("high", "open", "billing", "terracore", "Me cobraron dos veces el plan", 2, True),
        ("high", "waiting", "account", "okroot", "No puedo entrar con mi correo", 1.5, True),
        ("medium", "open", "question", "mikairo", "Como exporto mis habitos?", 4, True),
        ("medium", "resolved", "feature", "mikairo", "Quiero widgets en la pantalla de inicio", 20, True),
        ("medium", "closed", "question", "terracore", "Como agrego otra finca?", 35, True),
        ("medium", "new", "cancellation", "mikairo", "Quiero cancelar mi suscripcion", 0.1, False),
        ("low", "waiting", "question", "okroot", "Leen etiquetas en ingles?", 3, True),
        ("low", "closed", "other", "luminaw", "Solicitud de factura electronica", 50, True),
        ("low", "resolved", "bug", "mikairo", "Texto cortado en la pantalla de rachas", 12, True),
    ]
    tickets = []
    for index, (priority, status, category, slug, subject, days_ago, responded) in enumerate(tickets_spec):
        created = clock.now - timedelta(days=days_ago)
        first_hours, resolution_hours = policy.hours(priority)
        first_due, resolution_due = created + timedelta(hours=first_hours), created + timedelta(hours=resolution_hours)
        first_at = created + timedelta(hours=first_hours * (1.6 if index in (3, 5) else 0.5)) if responded else None
        resolved_at = created + timedelta(hours=resolution_hours * 0.7) if status in ("resolved", "closed") else None
        breached = (first_at and first_at > first_due) or (first_at is None and first_due < clock.now) or (resolved_at is None and resolution_due < clock.now)
        account = None
        if slug == "mikairo":
            account = mikairo_accounts[index * 7 % len(mikairo_accounts)]
        elif slug == "terracore":
            account = terracore_accounts[index % len(terracore_accounts)]
        ticket = Ticket.objects.create(
            product=products.get(slug), client=account.client if account else (ctx.clients[index % len(ctx.clients)] if ctx.clients and slug == "luminaw" else None),
            account=account, requester_name=f"Usuario {index + 1} Demo", requester_email=f"usuario{index + 1}@example.com", subject=subject,
            body=f"{subject}. Mensaje ficticio del cliente para el entorno de demostracion.", channel=["email", "in_app", "whatsapp", "web"][index % 4],
            category=category, priority=priority, status=status, assignee=None if status == "new" else agent, first_response_due=first_due,
            resolution_due=resolution_due, first_responded_at=first_at, resolved_at=resolved_at, breached=bool(breached),
            triage_summary="Clasificado por el agente de soporte (demo)." if index % 2 == 0 else "", triaged_by_agent=index % 2 == 0,
            suggested_reply="Hola, gracias por escribirnos. Ya lo estamos revisando." if index % 2 == 0 else "", created_by=ctx.owner,
        )
        Ticket.objects.filter(pk=ticket.pk).update(created_at=created)
        messages = [(created, True, False, ticket.body)]
        if first_at:
            messages.append((first_at, False, False, "Hola, gracias por escribirnos. Estamos revisando tu caso."))
            messages.append((first_at + timedelta(minutes=10), False, True, "Nota interna: revisar logs del sync de la cuenta."))
        if status == "waiting":
            messages.append(((first_at or created) + timedelta(hours=2), False, False, "Nos compartes una captura de pantalla?"))
        if resolved_at:
            messages.append((resolved_at - timedelta(hours=1), True, False, "Ya funciona, gracias."))
            messages.append((resolved_at, False, False, "Perfecto, cerramos el caso."))
        for at, customer, internal, body in messages:
            message = TicketMessage.objects.create(ticket=ticket, author=None if customer else agent, from_customer=customer, internal=internal, body=body)
            TicketMessage.objects.filter(pk=message.pk).update(created_at=min(at, clock.now))
        tickets.append(ticket)

    onboarding_spec = [
        ("terracore", "Hacienda El Roble (demo)", "active", 12, 18, None, 2),
        ("terracore", "Agro Sabana SAS (demo)", "done", 60, -20, 25, 4),
        ("mikairo", "Familia Demo Gomez", "stalled", 30, -5, None, 1),
        ("luminaw", "Clinica Andina (demo)", "active", 5, 25, None, 1),
    ]
    steps = ["Kickoff y accesos", "Configurar la cuenta", "Cargar datos iniciales", "Capacitacion del equipo"]
    for index, (slug, customer, status, started_ago, target_in, completed_ago, done_steps) in enumerate(onboarding_spec):
        started = clock.today - timedelta(days=started_ago)
        client = next((client for client in ctx.clients if client.name == customer), None)
        onboarding = Onboarding.objects.create(
            product=products.get(slug), client=client, account=terracore_accounts[index] if slug == "terracore" and terracore_accounts else None,
            customer=customer, owner=agent, status=status, started_on=started, target_on=clock.today + timedelta(days=target_in),
            completed_on=clock.today - timedelta(days=completed_ago) if completed_ago else None,
            notes="Sin respuesta del cliente hace 2 semanas." if status == "stalled" else "",
        )
        for position, title in enumerate(steps, start=1):
            OnboardingStep.objects.create(
                onboarding=onboarding, position=position, title=title, due_on=started + timedelta(days=position * 5),
                done_at=clock.day_start(started + timedelta(days=position * 4)) + timedelta(hours=15) if position <= done_steps else None,
            )

    closed = [ticket for ticket in tickets if ticket.status in ("resolved", "closed")]
    for index in range(24):
        kind = "csat" if index % 2 == 0 else "nps"
        score = rng.choice([5, 5, 4, 4, 3, 2]) if kind == "csat" else rng.choice([10, 9, 9, 8, 7, 6, 4, 2])
        slug = ["mikairo", "mikairo", "terracore", "okroot"][index % 4]
        SatisfactionResponse.objects.create(
            kind=kind, score=score, comment="" if index % 3 else ("Muy util" if score >= 4 else "Le falta estabilidad"), product=products.get(slug),
            account=mikairo_accounts[(index * 5) % len(mikairo_accounts)] if slug == "mikairo" else None,
            ticket=closed[index % len(closed)] if kind == "csat" and index < 8 else None, responded_at=clock.now - timedelta(days=rng.randint(1, 150), hours=index),
        )

    canceled = list(CommercialEvent.objects.filter(source__in=[sources["mikairo"], sources["terracore"]], type__in=("subscription.canceled", "subscription.cancellation_scheduled")).order_by("-occurred_at"))
    at_risk = list(ExternalAccount.objects.filter(source__in=[sources["mikairo"], sources["terracore"]], current_subscription_status__in=("past_due", "canceled")).order_by("pk")[:5])
    for index, account in enumerate(at_risk):
        score = [82, 71, 55, 38, 24][index]
        ChurnRisk.objects.create(
            product=account.source.product, client=account.client, account=account, customer=f"Cuenta {account.external_id}",
            score=score, level="high" if score >= 70 else "medium" if score >= 40 else "low",
            signals=[
                {"key": "subscription_state", "points": 40, "detail": account.current_subscription_status},
                {"key": "late_tickets", "points": 20, "detail": "1 ticket fuera de tiempo"},
                {"key": "low_satisfaction", "points": score - 60 if score > 60 else 0, "detail": "CSAT 2"},
            ],
            analysis="Uso en caida y pago pendiente; recomendable llamada (demo)." if index < 2 else "", actions=["Llamar al cliente", "Ofrecer un mes gratis"] if index < 2 else [],
            analyzed_at=clock.now - timedelta(days=1) if index < 2 else None, computed_at=clock.now - timedelta(hours=6),
        )
    if ctx.clients:
        ChurnRisk.objects.create(
            product=products.get("luminaw"), client=ctx.clients[2], customer=ctx.clients[2].name, score=46, level="medium",
            signals=[{"key": "renewal_without_opportunity", "points": 30, "detail": "Renovacion en 25 dias"}], computed_at=clock.now - timedelta(hours=6),
        )

    for index, (status, reason, recoverable) in enumerate([
        ("reported", "", None), ("analyzed", "Precio alto para su uso actual.", True), ("recovery", "Le falta integracion con Outlook.", True),
        ("recovered", "Problema de cobro resuelto.", True), ("lost", "Se cambio a una hoja de calculo.", False), ("lost", "Cerro la finca.", False),
    ]):
        if index >= len(canceled):
            break
        event = canceled[index]
        account = ExternalAccount.objects.filter(source=event.source, external_id=event.account_id).first()
        reported = event.occurred_at
        Cancellation.objects.create(
            event=event, account=account, client=account.client if account else None, product=event.source.product,
            customer=f"Cuenta {event.account_id}", scheduled=event.type == "subscription.cancellation_scheduled", reported_at=reported, status=status,
            crm_updated_at=reported + timedelta(minutes=5) if status != "reported" else None, reason=reason,
            analysis="Analisis del agente de exito del cliente (demo)." if status != "reported" else "", recoverable=recoverable,
            recovery_offer="Dos meses al 50% (demo)." if status in ("recovery", "recovered") else "",
            result_note={"recovered": "Volvio al plan Plus.", "lost": "No respondio a la oferta."}.get(status, ""),
            closed_at=reported + timedelta(days=6) if status in ("recovered", "lost") else None,
        )

    for slug, articles in {
        "mikairo": [("primeros-pasos", "Primeros pasos", True), ("sincronizar-calendario", "Sincronizar tu calendario", True), ("modo-sin-conexion", "Modo sin conexion", True), ("exportar-datos", "Exportar tus datos", False)],
        "terracore": [("registrar-animales", "Registrar animales", True), ("trabajar-sin-senal", "Trabajar sin senal", True), ("reportes-finanzas", "Reportes de finanzas", False)],
        "okroot": [("escanear-etiqueta", "Escanear una etiqueta", True), ("perfil-celiaco", "Configurar el perfil celiaco", False)],
    }.items():
        for position, (article_slug, title, published) in enumerate(articles, start=1):
            HelpArticle.objects.create(
                product=products.get(slug), slug=article_slug, language="es", title=title, summary=f"{title} en pocos pasos.",
                body=f"# {title}\n\n1. Abre la app.\n2. Sigue los pasos.\n\nArticulo de demostracion.", published=published, position=position * 10,
            )
    HelpArticle.objects.create(product=products.get("mikairo"), slug="getting-started", language="en", title="Getting started", summary="Your first habit.", body="Demo article.", published=True, position=10)


# Roadmap.

ROADMAP = {
    "mikairo": [
        ("now", "in_progress", "Coach con IA", "ai_coach", "2027-Q1"), ("now", "in_progress", "Calendario Outlook", "calendar_sync", "2026-Q4"),
        ("next", "planned", "Widgets de inicio", "", "2027-Q1"), ("next", "planned", "Retos en grupo", "", "2027-Q2"),
        ("later", "idea", "Integracion con relojes", "", "2027-Q3"), ("now", "released", "Modo sin conexion", "offline_mode", "2026-Q3"),
    ],
    "terracore": [
        ("now", "in_progress", "Finanzas por lote", "finance", "2026-Q4"), ("next", "planned", "Facturacion electronica DIAN", "", "2027-Q1"),
        ("later", "idea", "Sensores de ordeno", "", "2027-Q4"), ("now", "released", "Sanidad offline", "health", "2026-Q3"),
    ],
    "okroot": [
        ("now", "in_progress", "Perfil para diabetes", "profiles", "2027-Q1"), ("next", "planned", "Lectura en ingles", "scanner", "2027-Q2"),
        ("later", "dropped", "Recetas sugeridas", "", ""),
    ],
    "luminaw": [("next", "planned", "Portal de clientes", "", "2027-Q2"), ("later", "idea", "Calculadora de cotizacion", "", "")],
}


def _seed_roadmap(ctx, clock, products):
    for slug, items in ROADMAP.items():
        product = products.get(slug)
        if product is None:
            continue
        for position, (horizon, status, title, feature, quarter) in enumerate(items, start=1):
            RoadmapItem.objects.create(
                product=product, title=title, description=f"{title}: elemento ficticio del roadmap.", status=status, horizon=horizon,
                target_quarter=quarter, feature_key=feature, position=position, created_by=ctx.owner,
                released_at=clock.now - timedelta(days=40 + position) if status == "released" else None,
            )


def seed(ctx):
    if ProductSource.objects.exists():
        return
    clock = Clock(ctx.now)
    products = _products()
    sources = _seed_integrations(ctx, clock, products)
    _seed_marketing(ctx, clock, products)
    _seed_support(ctx, clock, products, sources)
    _seed_roadmap(ctx, clock, products)
