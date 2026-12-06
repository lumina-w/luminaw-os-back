"""An in-memory producer that answers like Mikairo's internal API and checks every assertion."""

import json
import uuid
from datetime import datetime, timezone as dt_timezone

import httpx
import jwt
from django.test import TestCase, override_settings

from integrations.client import ProducerClient
from integrations.models import ProductSource
from integrations.signer import AssertionSigner, generate_private_key_pem

PREFIX = "/internal/commercial/v1"
CATALOG_PREFIX = "/internal/catalog/v1"


def localized(es, en):
    return {"es": es, "en": en}


def technical_fixture():
    """A technical profile shaped like mikairo-back's `/internal/catalog/v1/technical` (ADR 0017)."""
    return {
        "commercial_status": "beta", "in_production": True, "launched_on": "2026-11-20",
        "surfaces": [
            {"code": "app_prod", "environment": "prod", "kind": "app", "label": "App", "url": "https://app.mikairo.test",
             "provider": "vps", "service": "mikairo-production-nginx", "internal_port": 8081, "health_url": "https://app.mikairo.test/health",
             "repository": "front"},
            {"code": "landing_stg", "environment": "stg", "kind": "landing", "label": "Landing", "url": "https://stg.mikairo.test",
             "provider": "vercel", "service": None, "internal_port": None, "health_url": None, "repository": None},
            {"code": "api_local", "environment": "local", "kind": "api", "label": "API", "url": "http://localhost:8000",
             "provider": None, "service": None, "internal_port": None, "health_url": None, "repository": None},
        ],
        "repositories": [
            {"code": "front", "name": "mikairo-front", "role": "frontend", "url": "https://github.test/mikairo-front", "default_branch": "dev", "description": None},
        ],
        "stack": [
            {"code": "react", "layer": "frontend", "category": "framework", "name": "React", "version": "19", "url": None, "repository": "front"},
        ],
        "clients": [{"name": "Acme", "url": None, "segment": "students"}],
        "links": [{"kind": "status", "label": "Status", "url": "https://status.mikairo.test"}],
        "runtime": {"python": "3.12.8", "django": "5.2", "djangorestframework": "3.16", "postgresql": "17.2"},
        "updated_at": stamp(29),
    }


def catalog_fixture(slug):
    """A catalog shaped like mikairo-back's `/internal/catalog/v1` answers."""
    item = lambda code, title: {"code": code, "title": localized(title, title), "description": localized("Descripcion", "Description")}
    return {
        "/product": {
            "slug": slug, "name": "Mikairo", "availability": "beta", "waitlist_url": None,
            "app_url": "https://app.mikairo.test", "docs_url": "https://docs.mikairo.test", "support_email": "hola@mikairo.test",
            "contact_whatsapp": "573001112233", "supported_locales": ["es", "en"],
            "tagline": localized("Habitos que duran", "Habits that last"), "summary": localized("Resumen", "Summary"),
            "value_proposition": {
                "headline": localized("Titular", "Headline"), "subheadline": localized("Subtitulo", "Subheadline"),
                "differentiators": [item("offline_first", "Offline")], "audiences": [item("students", "Students")],
            },
            "announcement": {"is_active": True, "text": localized("Lanzamiento", "Launch"), "cta_label": None, "cta_url": None},
            "updated_at": stamp(28),
        },
        "/features": {"items": [
            {"code": "streaks", "category": "habits", "status": "available", "is_highlighted": True, "sort_order": 2,
             "name": localized("Rachas", "Streaks"), "summary": localized("Rachas", "Streaks"), "description": localized("Rachas", "Streaks"),
             "docs_path": "/guide/streaks", "updated_at": stamp(27)},
            {"code": "calendar", "category": "calendar", "status": "coming_soon", "is_highlighted": False, "sort_order": 1,
             "name": localized("Calendario", "Calendar"), "summary": localized("Calendario", "Calendar"), "description": localized("Calendario", "Calendar"),
             "docs_path": None, "updated_at": stamp(26)},
        ]},
        "/plans": {"items": [
            {"code": "free", "status": "active", "is_featured": False, "sort_order": 0, "name": localized("Gratis", "Free"),
             "description": localized("Gratis", "Free"), "badge": None, "pricing_mode": "free",
             "prices": [{"currency": "COP", "interval": "month", "amount": "0.00", "launch_amount": None}],
             "limits": [{"key": "habits", "value": 5, "value_type": "integer", "label": localized("Habitos", "Habits")}],
             "feature_codes": ["streaks"], "cta_label": localized("Empezar", "Start"), "updated_at": stamp(29)},
        ]},
        "/technical": technical_fixture(),
        "/faqs": {"items": [
            {"code": "offline", "category": "offline", "surfaces": ["landing", "docs"], "is_published": True, "sort_order": 0,
             "question": localized("Funciona sin red?", "Does it work offline?"), "answer": localized("Si", "Yes"), "updated_at": stamp(25)},
        ]},
    }
SIGNING_KEY = generate_private_key_pem()


def stamp(day, hour=12, minute=0):
    return datetime(2026, 11, day, hour, minute, tzinfo=dt_timezone.utc).isoformat().replace("+00:00", "Z")


def account(account_id, updated_at, created_at=None, status="active", deleted_at=None):
    return {
        "id": account_id, "account_type": "individual", "status": status, "created_at": created_at or updated_at,
        "updated_at": updated_at, "deleted_at": deleted_at, "erased": False, "country": None, "members_count": 1,
        "current_plan_code": "free", "current_subscription_status": "free", "acquisition": None, "contact": None,
        "display_name": None,
    }


def tombstone(account_id, erased_at):
    return {
        "id": account_id, "account_type": "individual", "status": "deleted", "created_at": erased_at, "updated_at": erased_at,
        "deleted_at": erased_at, "erased": True, "country": None, "members_count": 0, "current_plan_code": None,
        "current_subscription_status": "free", "acquisition": None, "contact": None, "display_name": None,
    }


class FakeProducer:
    def __init__(self, public_key, slug="mikairo", environment="stg"):
        self.public_key, self.slug, self.environment = public_key, slug, environment
        self.accounts, self.tombstones, self.events, self.activity = {}, {}, [], {}
        self.failures = []
        self.requests = []
        self.responses = []
        self.seen_jti = set()
        self.catalog = catalog_fixture(slug)
        self.patches = []
        self.reject_patch = None
        self.meta = {
            "product": slug, "environment": environment, "contract_version": "1.0.2", "standard_version": "1.0.2",
            "capabilities": ["accounts", "events", "activity"], "reporting_timezone": "America/Bogota",
            "event_retention_days": 90, "server_time": stamp(30),
        }
        self.profile = {
            "product": slug, "display_name": "Mi Kairo", "summary": "Habit tracking.", "value_proposition": "Build habits that last.",
            "commercial_status": "beta", "in_production": False, "launched_on": None,
            "environments": [{"name": "prod", "app_url": "https://app.mikairo.test", "docs_url": "https://docs.mikairo.test", "api_url": None}],
            "clients": [{"name": "Pilot Co", "url": None, "segment": "pilot"}],
            "links": [{"kind": "repository", "label": "API", "url": "https://git.mikairo.test/api"}],
            "generated_at": stamp(30),
        }

    # Producer-side state changes, each written to the outbox like Mikairo does.
    def emit(self, event_type, account_id, data):
        sequence = len(self.events) + 1
        self.events.append({
            "event_id": str(uuid.uuid5(uuid.NAMESPACE_URL, f"{self.slug}/{sequence}")), "sequence": str(sequence),
            "type": event_type, "occurred_at": data.get("updated_at") or stamp(30), "account_id": account_id,
            "subject_id": None, "data": data,
        })

    def save_account(self, data, event_type="account.created"):
        self.accounts[data["id"]] = data
        self.emit(event_type, data["id"], dict(data))

    def erase(self, account_id, erased_at):
        self.accounts.pop(account_id, None)
        self.tombstones[account_id] = tombstone(account_id, erased_at)
        self.emit("account.erased", account_id, {})

    def prune_events(self, through_sequence):
        self.events = [e for e in self.events if int(e["sequence"]) > through_sequence]

    def fail_next(self, count, status=503, code="unavailable", headers=None):
        self.failures.extend([(status, code, headers or {})] * count)

    def handle(self, request):
        claims = jwt.decode(
            request.headers["authorization"].removeprefix("Bearer "), self.public_key, algorithms=["EdDSA"],
            audience=f"{self.slug}:{self.environment}", issuer=f"lumina-os:{self.environment}",
        )
        assert claims["jti"] not in self.seen_jti, "a jti was reused"
        self.seen_jti.add(claims["jti"])
        catalog = request.url.path.startswith(CATALOG_PREFIX)
        path = request.url.path.removeprefix(CATALOG_PREFIX if catalog else PREFIX)
        self.requests.append({"path": request.url.path if catalog else path, "params": dict(request.url.params), "scope": claims["scope"], "headers": dict(request.headers)})
        if self.failures:
            status, code, headers = self.failures.pop(0)
            return self.problem(status, code, headers)
        params = dict(request.url.params)
        if catalog and request.method == "PATCH":
            return self.patch_technical(path, claims, request)
        if catalog:
            if path not in self.catalog:
                return self.problem(404, "not_found")
            return self.ok(self.catalog[path], f"{CATALOG_PREFIX}{path}")
        if path == "/meta":
            return self.ok(self.meta, "/meta")
        if path == "/profile":
            if "profile" not in self.meta["capabilities"]:
                return self.problem(404, "capability_not_supported")
            return self.ok(self.profile, "/profile")
        if path == "/accounts":
            return self.page(self.account_list(params), params, "/accounts")
        if path.startswith("/accounts/"):
            found = self.accounts.get(path.rsplit("/", 1)[-1]) or self.tombstones.get(path.rsplit("/", 1)[-1])
            return self.ok(found, "/accounts/{account_id}") if found else self.problem(404, "not_found")
        if path == "/events":
            return self.event_page(params)
        if path == "/activity/daily":
            rows = [row for day, row in sorted(self.activity.items()) if params["from"] <= day <= params["to"]]
            return self.ok({"data": rows}, "/activity/daily")
        return self.problem(404, "not_found")

    def account_list(self, params):
        rows = sorted(self.accounts.values(), key=lambda a: (a["updated_at"], a["id"]))
        if params.get("include_deleted") != "true":
            rows = [a for a in rows if a["status"] != "deleted"]
        if params.get("updated_since"):
            rows = [a for a in rows if a["updated_at"] >= params["updated_since"]]
        return rows

    def page(self, rows, params, path):
        start = int(params.get("cursor") or 0)
        limit = int(params.get("limit", 100))
        chunk = rows[start:start + limit]
        has_more = start + limit < len(rows)
        return self.ok({"data": chunk, "page": {"next_cursor": str(start + len(chunk)) if chunk else None, "has_more": has_more}}, path)

    def event_page(self, params):
        after = int(params.get("after") or 0)
        if after and not any(int(e["sequence"]) == after for e in self.events):
            return self.problem(410, "cursor_expired")
        rows = [e for e in self.events if int(e["sequence"]) > after]
        limit = int(params.get("limit", 100))
        chunk = rows[:limit]
        next_cursor = chunk[-1]["sequence"] if chunk else str(after)
        return self.ok({"data": chunk, "page": {"next_cursor": next_cursor, "has_more": len(rows) > limit}}, "/events")

    def patch_technical(self, path, claims, request):
        if path != "/technical" or "/technical" not in self.catalog:
            return self.problem(404, "not_found")
        if claims["scope"] != "catalog:write":
            return self.problem(403, "insufficient_scope")
        current = self.catalog["/technical"]
        if request.headers.get("if-unmodified-since") != current["updated_at"]:
            return self.problem(409, "stale_resource")
        changes = json.loads(request.content)
        self.patches.append(changes)
        if self.reject_patch:
            body = {"type": "about:blank", "title": "Problem", "status": 400, "code": "validation_error", "errors": self.reject_patch}
            return httpx.Response(400, json=body, headers={"content-type": "application/problem+json"})
        self.catalog["/technical"] = {**current, **changes, "updated_at": stamp(30)}
        return self.ok(self.catalog["/technical"], f"{CATALOG_PREFIX}/technical")

    def ok(self, body, path):
        self.responses.append((path, json.loads(json.dumps(body))))
        return httpx.Response(200, json=body)

    def problem(self, status, code, headers=None):
        body = {"type": "about:blank", "title": "Problem", "status": status, "code": code}
        return httpx.Response(status, json=body, headers={"content-type": "application/problem+json", **(headers or {})})


@override_settings(
    INTEGRATIONS_ENVIRONMENT="stg", INTEGRATIONS_SIGNING_KEY=SIGNING_KEY, INTEGRATIONS_SIGNING_KEY_ID="lumina-os-test",
    INTEGRATIONS_ALLOWED_HOSTS=["mikairo.test"], INTEGRATIONS_ALERT_EMAILS=[],
)
class ProducerTestCase(TestCase):
    def setUp(self):
        self.source = ProductSource.objects.create(slug="mikairo", name="Mikairo", base_url="https://mikairo.test/internal/commercial/v1", enabled=True)
        self.signer = AssertionSigner.from_settings()
        self.producer = FakeProducer(self.signer.public_key_pem())
        self.sleeps = []

    def make_client(self, source=None):
        return ProducerClient(source or self.source, signer=self.signer, transport=httpx.MockTransport(self.producer.handle), sleep=self.sleeps.append)

    def with_meta(self):
        self.source.capabilities = ["accounts", "events", "activity"]
        self.source.environment, self.source.contract_version = "stg", "1.0.2"
        self.source.reporting_timezone = "America/Bogota"
        self.source.save()
