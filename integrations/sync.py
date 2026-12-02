"""Pull jobs that keep the replica in step with each producer (architecture section 5.1).

- `refresh_meta`: identity, environment, contract major and capabilities.
- `sync_events`: outbox pull after the stored cursor; each event is applied
  once per (source, event_id) and the cursor moves only with its batch.
- `sync_incremental`: accounts changed since the watermark minus an overlap.
- `reconcile_full`: every account, plus a detail lookup of local accounts the
  list no longer returns; differences are corrected and counted as drift.
- `sync_activity`: daily aggregates, never recomputed from raw events.

Every job records a `SyncRun`. Only the billing-free capabilities of the
Mikairo pilot are pulled; plans, subscriptions and payments come with the
first producer that sells (TerraCore).
"""

import logging
from contextlib import contextmanager
from datetime import timedelta
from urllib.parse import quote
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime

from os_ui.audit import record as audit
from os_ui.models import AuditEvent

from .alerts import alert
from .client import ProducerError
from .models import AlertNotice, ActivityDaily, CommercialEvent, ExternalAccount, ProductSource, SyncKind, SyncRun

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

SCOPE_META = "commercial.meta:read"
SCOPE_ACCOUNTS = "commercial.accounts:read"
SCOPE_EVENTS = "commercial.events:read"
SCOPE_ACTIVITY = "commercial.activity:read"


def instant(raw):
    value = parse_datetime(raw) if raw else None
    if raw and (value is None or timezone.is_naive(value)):
        raise ProducerError("invalid_response", detail="Bad timestamp.")
    return value


def iso(value):
    return value.astimezone(ZoneInfo("UTC")).isoformat().replace("+00:00", "Z") if value else None


def source_today(source):
    return timezone.now().astimezone(ZoneInfo(source.reporting_timezone or settings.TIME_ZONE)).date()


@contextmanager
def tracked(source, kind):
    run = SyncRun.objects.create(source=source, kind=kind)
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
    run.save()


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
    with tracked(source, SyncKind.META) as run:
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
    """Keep pseudonymous facts only (architecture 5.4, IPI-SYNC-06). True when the replica changed."""
    account = ExternalAccount.objects.filter(source=source, external_id=external_id).first()
    # Always wipe: account events may have arrived after an earlier erasure (replay, cursor rewind).
    CommercialEvent.objects.filter(source=source, account_id=external_id, type__startswith="account.").exclude(type="account.erased").update(data={})
    if account is not None and account.erased:
        return False
    tombstone = {
        "status": "deleted", "erased": True, "country": "", "acquisition": None, "current_plan_code": "",
        "current_subscription_status": "free", "members_count": 0,
    }
    if account is None:
        ExternalAccount.objects.create(
            source=source, external_id=external_id, account_type="individual", source_created_at=at,
            source_updated_at=at, deleted_at=at, **tombstone,
        )
    else:
        for name, value in tombstone.items():
            setattr(account, name, value)
        account.deleted_at = account.deleted_at or at
        account.source_updated_at = max(account.source_updated_at, at)
        account.save()
    logger.info("integrations.erased source=%s", source.slug)
    return True


def upsert_account(source, data):
    """Apply an Account snapshot unless the replica holds a newer or erased one.

    Returns True when a business field changed (a change of `updated_at` alone is not drift).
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
        return True
    if account.erased or account.source_updated_at > updated_at:
        return False
    changed = [name for name, value in fields.items() if getattr(account, name) != value]
    for name in changed:
        setattr(account, name, fields[name])
    account.source_updated_at = updated_at
    account.save(update_fields=[*changed, "source_updated_at", "synced_at"])
    return bool(changed)


def apply_event(source, item):
    """Store and apply one event. Returns 1 for a new event, 0 for a replay."""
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
        return 0
    if event.type == "account.erased":
        erase_account(source, event.account_id, event.occurred_at)
    elif event.type.startswith("account.") and event.data.get("id") == event.account_id:
        upsert_account(source, event.data)
    return 1


def sync_events(source, client):
    with tracked(source, SyncKind.EVENTS) as run:
        try:
            for _ in range(MAX_PAGES):
                body = client.get("/events", SCOPE_EVENTS, {"after": source.event_cursor or None, "limit": PAGE_LIMIT})
                run.pages += 1
                with transaction.atomic():
                    for item in body["data"]:
                        run.records += apply_event(source, item)
                    source.event_cursor = body["page"].get("next_cursor") or source.event_cursor
                    source.save(update_fields=["event_cursor"])
                if not body["page"]["has_more"]:
                    break
        except ProducerError as exc:
            if exc.code == "cursor_expired":
                # The producer pruned past our cursor: replay what it still holds and reconcile the rest.
                source.event_cursor, source.reconcile_requested = "", True
                source.save(update_fields=["event_cursor", "reconcile_requested"])
            raise


def sync_incremental(source, client):
    with tracked(source, SyncKind.INCREMENTAL) as run:
        since = source.accounts_watermark - WATERMARK_OVERLAP if source.accounts_watermark else None
        params = {"updated_since": iso(since), "include_deleted": "true"}
        for rows in _pages(client, "/accounts", SCOPE_ACCOUNTS, params, run, MAX_PAGES):
            with transaction.atomic():
                for data in rows:
                    upsert_account(source, data)
                    run.records += 1
                    seen = instant(data["updated_at"])
                    if source.accounts_watermark is None or seen > source.accounts_watermark:
                        source.accounts_watermark = seen
                source.save(update_fields=["accounts_watermark"])


def reconcile_full(source, client):
    refresh_meta(source, client)
    with tracked(source, SyncKind.FULL) as run:
        initial_load = not ExternalAccount.objects.filter(source=source).exists()
        seen = set()
        for rows in _pages(client, "/accounts", SCOPE_ACCOUNTS, {"include_deleted": "true"}, run, MAX_FULL_PAGES, complete=True):
            with transaction.atomic():
                for data in rows:
                    seen.add(data["id"])
                    run.records += 1
                    if upsert_account(source, data) and not initial_load:
                        run.drift_count += 1
        # The list leaves erased accounts out, so ask for each local account it did not return.
        local = set(ExternalAccount.objects.filter(source=source, erased=False).values_list("external_id", flat=True))
        for external_id in sorted(local - seen):
            try:
                data = client.get(f"/accounts/{quote(external_id, safe='')}", SCOPE_ACCOUNTS)
            except ProducerError as exc:
                if exc.code != "not_found":
                    raise
                data = None
            changed = upsert_account(source, data) if data else erase_account(source, external_id, timezone.now())
            run.drift_count += int(changed)
        source.reconcile_requested = False
        source.save(update_fields=["reconcile_requested"])
        if run.drift_count > max(len(seen), 1) * DRIFT_ALERT_RATIO:
            alert(source, AlertNotice.Kind.DRIFT, f"drift={run.drift_count} accounts={len(seen)}")


def sync_activity(source, client):
    with tracked(source, SyncKind.ACTIVITY) as run:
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
                    ActivityDaily.objects.update_or_create(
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
                    if source.activity_through is None or day > source.activity_through:
                        source.activity_through = day
                source.save(update_fields=["activity_through"])
            start = end + timedelta(days=1)


def enabled_sources():
    return ProductSource.objects.filter(enabled=True)
