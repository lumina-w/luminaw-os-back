"""Pull jobs that keep the replica in step with each producer (architecture section 5.1).

- `refresh_meta`: identity, environment, contract major and capabilities.
- `sync_events`: outbox pull after the stored cursor; each event is applied
  once per (source, event_id) and the cursor moves only with its batch.
- `sync_incremental`: accounts changed since the watermark minus an overlap.
- `reconcile_full`: every account, plus a detail lookup of local accounts the
  list no longer returns; differences are corrected and counted as drift.
- `sync_activity`: daily aggregates, never recomputed from raw events.
- `sync_profile`: the product's commercial profile (contract 1.1.0), replaced whole.
- `sync_catalog`: the product catalog (product copy, features, plans, FAQs) from the
  producer's `/internal/catalog/v1` (mikairo-back ADR 0016), replaced whole.

Every job records a `SyncRun` with what it read, created, updated and
skipped. A malformed record fails its whole batch and the cursor stays put:
nothing is skipped silently. Only the billing-free capabilities of the
Mikairo pilot are pulled; plans, subscriptions and payments come with the
first producer that sells (TerraCore).
"""

import logging
import uuid
from contextlib import contextmanager
from datetime import timedelta
from urllib.parse import quote, urlsplit
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime

from os_ui.audit import record as audit
from os_ui.models import AuditEvent

from infra.surfaces import apply_catalog_surfaces

from integrations import catalog as catalog_contract
from integrations.alerts import alert
from integrations.client import ProducerError
from integrations.models import (
    AlertNotice, ActivityDaily, CommercialEvent, ExternalAccount, ProductCatalog, ProductProfile, ProductSource, SyncKind, SyncRun,
    destination_problem,
)

logger = logging.getLogger(__name__)

SUPPORTED_CONTRACT_MAJOR = "1"
PAGE_LIMIT = 500
MAX_PAGES = 200
MAX_FULL_PAGES = 2000
WATERMARK_OVERLAP = timedelta(minutes=10)
ACTIVITY_BACKFILL_DAYS = 90
ACTIVITY_MAX_RANGE_DAYS = 92
# Days the producer aggregated late or recomputed are asked for again within this window.
ACTIVITY_REFRESH_DAYS = 7
DRIFT_ALERT_RATIO = 0.005
CIRCUIT_THRESHOLD = 5
CIRCUIT_COOLDOWN = timedelta(minutes=30)
# Matches the scheduler's ABANDONED_AFTER: a crashed runner blocks its source for at most this long.
LEASE = timedelta(minutes=30)

CREATED, UPDATED, SKIPPED = "created", "updated", "skipped"

SCOPE_META = "commercial.meta:read"
SCOPE_ACCOUNTS = "commercial.accounts:read"
SCOPE_EVENTS = "commercial.events:read"
SCOPE_ACTIVITY = "commercial.activity:read"

# Enums of contract 1.1.0 (`ProductProfile`); anything else fails the run instead of reaching a page.
PROFILE_STATUSES = ("internal", "beta", "presale", "live", "paused", "discontinued")
PROFILE_ENVIRONMENTS = ("prod", "stg", "dev", "local")
PROFILE_LINK_KINDS = ("repository", "documentation", "design", "dashboard", "monitoring", "status", "support", "legal", "marketing", "other")
PROFILE_MAX_ITEMS = 100


def instant(raw):
    value = parse_datetime(raw) if raw else None
    if raw and (value is None or timezone.is_naive(value)):
        raise ProducerError("invalid_response", detail="Bad timestamp.")
    return value


def iso(value):
    return value.astimezone(ZoneInfo("UTC")).isoformat().replace("+00:00", "Z") if value else None


def source_today(source):
    return timezone.now().astimezone(ZoneInfo(source.reporting_timezone or settings.TIME_ZONE)).date()


class SourceBusy(Exception):
    """Another runner holds the source's lease."""


@contextmanager
def leased(source, now=None):
    """Hold the source for one runner. A crashed runner's lease expires after `LEASE`."""
    now = now or timezone.now()
    owner = uuid.uuid4().hex
    taken = ProductSource.objects.filter(pk=source.pk).filter(Q(lease_until__isnull=True) | Q(lease_until__lte=now)).update(lease_until=now + LEASE, lease_owner=owner)
    if not taken:
        raise SourceBusy(source.slug)
    try:
        yield
    finally:
        ProductSource.objects.filter(pk=source.pk, lease_owner=owner).update(lease_until=None, lease_owner="")


def count(run, outcome):
    setattr(run, outcome, getattr(run, outcome) + 1)


@contextmanager
def tracked(source, kind, client=None):
    run = SyncRun.objects.create(source=source, kind=kind)
    run.client, run.retries_before = client, (client.retries if client is not None else 0)
    try:
        yield run
    except ProducerError as exc:
        detail = f"{exc.detail} request_id={exc.request_id}".strip() if exc.request_id else exc.detail
        _finish(run, SyncRun.Status.FAILED, exc.code, detail)
        logger.warning("integrations.failed source=%s kind=%s code=%s status=%s request_id=%s", source.slug, kind, exc.code, exc.status, exc.request_id)
        if exc.is_auth_failure:
            stop_source(source, exc)
        elif kind == SyncKind.FULL:
            alert(source, AlertNotice.Kind.RECONCILE_FAILED, f"code={exc.code} status={exc.status}")
        raise
    except Exception:
        _finish(run, SyncRun.Status.FAILED, "internal_error")
        logger.exception("integrations.failed source=%s kind=%s code=internal_error", source.slug, kind)
        raise
    else:
        _finish(run, SyncRun.Status.SUCCEEDED)


def stop_source(source, exc):
    """IPI-ERR-03: a 401 or 403 is a configuration fault. Disable the source until an admin re-enables it."""
    if source.enabled:
        source.enabled = False
        source.save(update_fields=["enabled"])
    audit(AuditEvent.Action.INTEGRATION_AUTH, username="system", status_code=exc.status, path=f"integrations:{source.slug}:{exc.code}")
    alert(source, AlertNotice.Kind.AUTH_FAILED, f"code={exc.code} status={exc.status} request_id={exc.request_id}. Source disabled.")


def _finish(run, status, code="", detail=""):
    run.status, run.error_code, run.detail, run.finished_at = status, code, detail[:300], timezone.now()
    if run.client is not None:
        run.retries = run.client.retries - run.retries_before
    run.save()
    if status == SyncRun.Status.FAILED:
        from work.events import publish

        publish(
            "integrations.sync_failed",
            source="integrations",
            instance=run,
            object_type="sync_run",
            product=run.source.product_id,
            payload={"source": run.source.slug, "kind": run.kind, "error_code": code},
        )


def record_tick(source, succeeded):
    """Circuit breaker over scheduler ticks: five failed ticks in a row pause the source."""
    if succeeded:
        if source.consecutive_failures or source.circuit_open_until:
            source.consecutive_failures, source.circuit_open_until = 0, None
            source.save(update_fields=["consecutive_failures", "circuit_open_until"])
        return
    source.consecutive_failures += 1
    if source.consecutive_failures >= CIRCUIT_THRESHOLD:
        source.circuit_open_until = timezone.now() + CIRCUIT_COOLDOWN
        alert(source, AlertNotice.Kind.CIRCUIT_OPEN, f"failures={source.consecutive_failures}; paused until {source.circuit_open_until:%Y-%m-%d %H:%M} UTC.")
    source.save(update_fields=["consecutive_failures", "circuit_open_until"])


def _pages(client, path, scope, params, run, max_pages, complete=False):
    cursor = None
    for _ in range(max_pages):
        body = client.get(path, scope, {**params, "limit": PAGE_LIMIT, "cursor": cursor})
        run.pages += 1
        yield body["data"]
        cursor = body["page"].get("next_cursor")
        if not body["page"]["has_more"] or not cursor:
            return
    logger.warning("integrations.page_cap source=%s path=%s pages=%s", run.source.slug, path, max_pages)
    if complete:
        raise ProducerError("page_cap", detail=f"More than {max_pages} pages.")


def refresh_meta(source, client):
    with tracked(source, SyncKind.META, client) as run:
        meta = client.get("/meta", SCOPE_META)
        version = str(meta.get("contract_version", ""))
        if meta.get("product") != source.slug:
            raise ProducerError("product_mismatch", detail=f"Producer reports {str(meta.get('product'))[:40]}.")
        if meta.get("environment") != settings.INTEGRATIONS_ENVIRONMENT:
            raise ProducerError("environment_mismatch", detail=f"Producer is {str(meta.get('environment'))[:8]}.")
        if version.split(".")[0] != SUPPORTED_CONTRACT_MAJOR:
            raise ProducerError("unsupported_contract", detail=f"Contract {version[:20]}.")
        source.environment = meta["environment"]
        source.contract_version = version
        source.capabilities = list(meta.get("capabilities", []))
        source.reporting_timezone = meta.get("reporting_timezone") or ""
        source.meta_checked_at = timezone.now()
        source.save(update_fields=["environment", "contract_version", "capabilities", "reporting_timezone", "meta_checked_at"])
        run.records = 1


def erase_account(source, external_id, at):
    """Keep pseudonymous facts only (architecture 5.4, IPI-SYNC-06). Returns the outcome for the replica."""
    account = ExternalAccount.objects.filter(source=source, external_id=external_id).first()
    # Always wipe: account events may have arrived after an earlier erasure (replay, cursor rewind).
    CommercialEvent.objects.filter(source=source, account_id=external_id, type__startswith="account.").exclude(type="account.erased").update(data={})
    if account is not None and account.erased:
        return SKIPPED
    tombstone = {
        "status": "deleted", "erased": True, "country": "", "acquisition": None, "current_plan_code": "",
        "current_subscription_status": "free", "members_count": 0,
    }
    if account is None:
        ExternalAccount.objects.create(
            source=source, external_id=external_id, account_type="individual", source_created_at=at,
            source_updated_at=at, deleted_at=at, **tombstone,
        )
        outcome = CREATED
    else:
        for name, value in tombstone.items():
            setattr(account, name, value)
        account.deleted_at = account.deleted_at or at
        account.source_updated_at = max(account.source_updated_at, at)
        account.save()
        outcome = UPDATED
    logger.info("integrations.erased source=%s", source.slug)
    return outcome


def upsert_account(source, data):
    """Apply an Account snapshot unless the replica holds a newer or erased one.

    Only producer-owned fields are written; `client` (the CRM link) is Lúmina
    OS's own and never touched. A change of `updated_at` alone is `SKIPPED`,
    not drift.
    """
    if data.get("erased"):
        return erase_account(source, data["id"], instant(data["updated_at"]))
    updated_at = instant(data["updated_at"])
    fields = {
        "account_type": data["account_type"],
        "status": data["status"],
        "source_created_at": instant(data["created_at"]),
        "deleted_at": instant(data.get("deleted_at")),
        "country": data.get("country") or "",
        "members_count": data["members_count"],
        "current_plan_code": data.get("current_plan_code") or "",
        "current_subscription_status": data["current_subscription_status"],
        "acquisition": data.get("acquisition"),
    }
    account = ExternalAccount.objects.filter(source=source, external_id=data["id"]).first()
    if account is None:
        ExternalAccount.objects.create(source=source, external_id=data["id"], source_updated_at=updated_at, **fields)
        return CREATED
    if account.erased or account.source_updated_at > updated_at:
        return SKIPPED
    changed = [name for name, value in fields.items() if getattr(account, name) != value]
    for name in changed:
        setattr(account, name, fields[name])
    account.source_updated_at = updated_at
    account.save(update_fields=[*changed, "source_updated_at", "synced_at"])
    return UPDATED if changed else SKIPPED


def apply_event(source, item):
    """Store and apply one event. Returns the outcome; a replayed event is `SKIPPED`."""
    data = item.get("data") or {}
    if item["type"].startswith("account.") and ExternalAccount.objects.filter(source=source, external_id=item["account_id"], erased=True).exists():
        data = {}
    event, created = CommercialEvent.objects.get_or_create(
        source=source,
        event_id=item["event_id"],
        defaults={
            "sequence": int(item["sequence"]),
            "type": item["type"],
            "occurred_at": instant(item["occurred_at"]),
            "account_id": item["account_id"],
            "subject_id": item.get("subject_id") or "",
            "data": data,
        },
    )
    if not created:
        return SKIPPED
    if event.type == "account.erased":
        erase_account(source, event.account_id, event.occurred_at)
    elif event.type.startswith("account.") and event.data.get("id") == event.account_id:
        upsert_account(source, event.data)
    return CREATED


def sync_events(source, client):
    with tracked(source, SyncKind.EVENTS, client) as run:
        try:
            for _ in range(MAX_PAGES):
                body = client.get("/events", SCOPE_EVENTS, {"after": source.event_cursor or None, "limit": PAGE_LIMIT})
                run.pages += 1
                with transaction.atomic():
                    for item in body["data"]:
                        run.records += 1
                        count(run, apply_event(source, item))
                    source.event_cursor = body["page"].get("next_cursor") or source.event_cursor
                    source.save(update_fields=["event_cursor"])
                if not body["page"]["has_more"]:
                    break
        except ProducerError as exc:
            if exc.code == "cursor_expired":
                # IPI-SYNC-06: the producer pruned past our cursor. The scheduler holds events
                # until a full reconciliation succeeds, then replays what the producer still has.
                source.event_cursor, source.reconcile_requested = "", True
                source.save(update_fields=["event_cursor", "reconcile_requested"])
            raise


def sync_incremental(source, client):
    with tracked(source, SyncKind.INCREMENTAL, client) as run:
        since = source.accounts_watermark - WATERMARK_OVERLAP if source.accounts_watermark else None
        params = {"updated_since": iso(since), "include_deleted": "true"}
        for rows in _pages(client, "/accounts", SCOPE_ACCOUNTS, params, run, MAX_PAGES):
            with transaction.atomic():
                for data in rows:
                    run.records += 1
                    count(run, upsert_account(source, data))
                    seen = instant(data["updated_at"])
                    if source.accounts_watermark is None or seen > source.accounts_watermark:
                        source.accounts_watermark = seen
                source.save(update_fields=["accounts_watermark"])


def reconcile_full(source, client):
    """Walk every account, then look up each local account the walk did not list.

    The walk commits page by page and checkpoints its cursor, so an interrupted
    run resumes where it stopped instead of starting over. Accounts listed
    during the pass carry `last_seen_at`; the ones that were not are asked for
    one by one, and only a `404` or a tombstone erases them: an account missing
    from a page is never deleted on that evidence alone.
    """
    refresh_meta(source, client)
    with tracked(source, SyncKind.FULL, client) as run:
        initial_load = not SyncRun.objects.filter(source=source, kind=SyncKind.FULL, status=SyncRun.Status.SUCCEEDED).exists()
        if not source.full_cursor or source.full_started_at is None:
            source.full_cursor, source.full_started_at = "", timezone.now()
            source.save(update_fields=["full_cursor", "full_started_at"])
        else:
            logger.info("integrations.resumed source=%s kind=full", source.slug)
        cursor = source.full_cursor or None
        for _ in range(MAX_FULL_PAGES):
            body = client.get("/accounts", SCOPE_ACCOUNTS, {"include_deleted": "true", "limit": PAGE_LIMIT, "cursor": cursor})
            run.pages += 1
            rows = body["data"]
            cursor = body["page"].get("next_cursor")
            more = bool(body["page"]["has_more"] and cursor)
            with transaction.atomic():
                for data in rows:
                    run.records += 1
                    outcome = upsert_account(source, data)
                    count(run, outcome)
                    if outcome != SKIPPED and not initial_load:
                        run.drift_count += 1
                ExternalAccount.objects.filter(source=source, external_id__in=[data["id"] for data in rows]).update(last_seen_at=timezone.now())
                source.full_cursor = cursor if more else ""
                source.save(update_fields=["full_cursor"])
            if not more:
                break
        else:
            logger.warning("integrations.page_cap source=%s path=/accounts pages=%s", source.slug, MAX_FULL_PAGES)
            raise ProducerError("page_cap", detail=f"More than {MAX_FULL_PAGES} pages; the next run resumes.")
        missing = ExternalAccount.objects.filter(source=source, erased=False).exclude(last_seen_at__gte=source.full_started_at)
        for external_id in sorted(missing.values_list("external_id", flat=True)):
            try:
                data = client.get(f"/accounts/{quote(external_id, safe='')}", SCOPE_ACCOUNTS)
            except ProducerError as exc:
                if exc.code != "not_found":
                    raise
                data = None
            outcome = upsert_account(source, data) if data else erase_account(source, external_id, timezone.now())
            count(run, outcome)
            run.drift_count += int(outcome != SKIPPED)
        source.reconcile_requested, source.full_started_at = False, None
        source.save(update_fields=["reconcile_requested", "full_started_at"])
        if run.drift_count > max(run.records, 1) * DRIFT_ALERT_RATIO:
            alert(source, AlertNotice.Kind.DRIFT, f"drift={run.drift_count} accounts={run.records}")


def sync_activity(source, client):
    with tracked(source, SyncKind.ACTIVITY, client) as run:
        last_day = source_today(source) - timedelta(days=1)
        if source.activity_through:
            start = min(source.activity_through + timedelta(days=1), last_day - timedelta(days=ACTIVITY_REFRESH_DAYS - 1))
        else:
            start = last_day - timedelta(days=ACTIVITY_BACKFILL_DAYS - 1)
        while start <= last_day:
            end = min(start + timedelta(days=ACTIVITY_MAX_RANGE_DAYS - 1), last_day)
            body = client.get("/activity/daily", SCOPE_ACTIVITY, {"from": start.isoformat(), "to": end.isoformat()})
            run.pages += 1
            with transaction.atomic():
                for row in body["data"]:
                    day = parse_date(row["date"])
                    _, created = ActivityDaily.objects.update_or_create(
                        source=source,
                        date=day,
                        defaults={
                            "registered_users": row["registered_users"],
                            "new_users": row["new_users"],
                            "active_users_1d": row["active_users_1d"],
                            "active_users_7d": row["active_users_7d"],
                            "active_users_30d": row["active_users_30d"],
                            "active_accounts_30d": row.get("active_accounts_30d"),
                            "features": row.get("features") or [],
                        },
                    )
                    run.records += 1
                    count(run, CREATED if created else UPDATED)
                    if source.activity_through is None or day > source.activity_through:
                        source.activity_through = day
                source.save(update_fields=["activity_through"])
            start = end + timedelta(days=1)


def _profile_text(value, name, max_length, required=False):
    if value is None and not required:
        return ""
    if not isinstance(value, str) or len(value) > max_length or (required and not value.strip()):
        raise ProducerError("invalid_response", detail=f"Bad profile {name}.")
    return value


def _profile_url(value, name, required=False):
    """Only absolute http(s) URLs reach the replica: the panel renders them as links."""
    if value is None and not required:
        return None
    text = _profile_text(value, name, 2000, required=True)
    parts = urlsplit(text)
    if parts.scheme not in ("http", "https") or not parts.netloc:
        raise ProducerError("invalid_response", detail=f"Bad profile {name}.")
    return text


def _profile_list(body, name):
    value = body.get(name)
    if not isinstance(value, list) or len(value) > PROFILE_MAX_ITEMS or not all(isinstance(item, dict) for item in value):
        raise ProducerError("invalid_response", detail=f"Bad profile {name}.")
    return value


def parse_profile(source, body):
    """Validate a `ProductProfile` body into replica fields; ProducerError on anything off contract."""
    if not isinstance(body, dict) or body.get("product") != source.slug:
        raise ProducerError("product_mismatch", detail="Profile of another product.")
    status = body.get("commercial_status")
    if status is not None and status not in PROFILE_STATUSES:
        raise ProducerError("invalid_response", detail="Bad profile commercial_status.")
    in_production = body.get("in_production")
    if in_production is not None and not isinstance(in_production, bool):
        raise ProducerError("invalid_response", detail="Bad profile in_production.")
    launched_on = None
    if body.get("launched_on") is not None:
        launched_on = parse_date(_profile_text(body["launched_on"], "launched_on", 10))
        if launched_on is None:
            raise ProducerError("invalid_response", detail="Bad profile launched_on.")
    environments, seen = [], set()
    for item in _profile_list(body, "environments"):
        name = item.get("name")
        if name not in PROFILE_ENVIRONMENTS or name in seen:
            raise ProducerError("invalid_response", detail="Bad profile environment.")
        seen.add(name)
        environments.append({"name": name, **{kind: _profile_url(item.get(kind), f"environments.{kind}") for kind in ("app_url", "docs_url", "api_url")}})
    clients = [
        {
            "name": _profile_text(item.get("name"), "clients.name", 160, required=True),
            "url": _profile_url(item.get("url"), "clients.url"),
            "segment": _profile_text(item.get("segment"), "clients.segment", 80) or None,
        }
        for item in _profile_list(body, "clients")
    ]
    links = []
    for item in _profile_list(body, "links"):
        if item.get("kind") not in PROFILE_LINK_KINDS:
            raise ProducerError("invalid_response", detail="Bad profile links.kind.")
        links.append({
            "kind": item["kind"],
            "label": _profile_text(item.get("label"), "links.label", 120, required=True),
            "url": _profile_url(item.get("url"), "links.url", required=True),
        })
    return {
        "display_name": _profile_text(body.get("display_name"), "display_name", 120),
        "summary": _profile_text(body.get("summary"), "summary", 1000),
        "value_proposition": _profile_text(body.get("value_proposition"), "value_proposition", 2000),
        "commercial_status": status or "",
        "in_production": in_production,
        "launched_on": launched_on,
        "environments": environments,
        "clients": clients,
        "links": links,
        "generated_at": instant(body.get("generated_at")),
    }


def sync_profile(source, client):
    with tracked(source, SyncKind.PROFILE, client) as run:
        fields = parse_profile(source, client.get("/profile", SCOPE_META))
        if fields["generated_at"] is None:
            raise ProducerError("invalid_response", detail="Bad profile generated_at.")
        run.records = 1
        profile = ProductProfile.objects.filter(source=source).first()
        if profile is None:
            ProductProfile.objects.create(source=source, **fields)
            count(run, CREATED)
            return
        changed = [name for name, value in fields.items() if name != "generated_at" and getattr(profile, name) != value]
        for name, value in fields.items():
            setattr(profile, name, value)
        profile.save()
        count(run, UPDATED if changed else SKIPPED)


def sync_catalog(source, client):
    """Replace the catalog replica with the producer's product, features, plans and FAQs.

    The catalog API is a sibling of the commercial one on the same private server and
    trusts the same signing key; the client reaches it by absolute URL, checked against
    the destination allowlist like the commercial base URL.
    """
    with tracked(source, SyncKind.CATALOG, client) as run:
        base = source.catalog_base_url.rstrip("/")
        problem = destination_problem(base) if base else "No catalog base URL."
        if problem:
            raise ProducerError("destination_not_allowed", detail=problem)

        def read(path):
            run.pages += 1
            return client.get(f"{base}{path}", catalog_contract.SCOPE_CATALOG)

        product = catalog_contract.parse_product(read("/product"), source.slug)
        features = catalog_contract.ordered(catalog_contract.parse_feature(row) for row in catalog_contract.items(read("/features"), "features"))
        plans = catalog_contract.ordered(catalog_contract.parse_plan(row) for row in catalog_contract.items(read("/plans"), "plans"))
        faqs = catalog_contract.ordered(catalog_contract.parse_faq(row) for row in catalog_contract.items(read("/faqs"), "faqs"))
        try:
            technical = catalog_contract.parse_technical(read("/technical"))
        except ProducerError as exc:
            # A producer before ADR 0017 answers 404: the rest of the catalog still syncs.
            if exc.status != 404:
                raise
            technical = {}
        stamps = [product["updated_at"], *(row["updated_at"] for row in (*features, *plans, *faqs))]
        if technical:
            stamps.append(technical["updated_at"])
        fields = {
            "product": product, "features": features, "plans": plans, "faqs": faqs, "technical": technical,
            "updated_at": max(parse_datetime(stamp) for stamp in stamps),
        }
        run.records = 1 + len(features) + len(plans) + len(faqs)
        replica = ProductCatalog.objects.filter(source=source).first()
        if replica is None:
            ProductCatalog.objects.create(source=source, **fields)
            if technical:
                apply_catalog_surfaces(source.product, technical["surfaces"])
            count(run, CREATED)
            return
        changed = any(getattr(replica, name) != value for name, value in fields.items())
        for name, value in fields.items():
            setattr(replica, name, value)
        replica.save()
        if technical:
            apply_catalog_surfaces(source.product, technical["surfaces"])
        count(run, UPDATED if changed else SKIPPED)


TECHNICAL_FIELDS = ("commercial_status", "in_production", "launched_on", "surfaces", "repositories", "stack", "clients", "links")


def update_technical(source, client, changes):
    """Write a partial technical profile through the producer and keep its answer in the replica.

    The producer validates and owns the data; `If-Unmodified-Since` carries the replica's
    `updated_at`, so an edit made elsewhere since the last read answers 409 instead of
    being overwritten.
    """
    unknown = set(changes) - set(TECHNICAL_FIELDS)
    if unknown:
        raise ValueError(f"Unknown technical fields: {', '.join(sorted(unknown))}.")
    base = source.catalog_base_url.rstrip("/")
    problem = destination_problem(base) if base else "No catalog base URL."
    if problem:
        raise ProducerError("destination_not_allowed", detail=problem)
    replica = ProductCatalog.objects.filter(source=source).first()
    stamp = (replica.technical or {}).get("updated_at") if replica else None
    body = client.patch(f"{base}/technical", catalog_contract.SCOPE_CATALOG_WRITE, changes, if_unmodified_since=stamp)
    technical = catalog_contract.parse_technical(body)
    if replica is None:
        replica = ProductCatalog.objects.create(source=source, technical=technical)
    else:
        replica.technical = technical
        replica.save(update_fields=["technical", "synced_at"])
    apply_catalog_surfaces(source.product, technical["surfaces"])
    return technical


def enabled_sources():
    return ProductSource.objects.filter(enabled=True)
