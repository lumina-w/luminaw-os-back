"""Decides which pull jobs are due. The `sync` service of deploy/app/compose.yml runs `sync_integrations due` every 5 minutes."""

import logging
from datetime import timedelta

from django.utils import timezone

from os_ui.audit import record as audit
from os_ui.models import AuditEvent

from integrations.alerts import alert
from integrations.client import ProducerClient, ProducerError
from integrations.metrics import compute_metrics
from integrations.models import AlertNotice, SyncKind, SyncRun, destination_problem
from integrations.signer import AssertionSigner
from integrations.sync import SourceBusy, enabled_sources, leased, reconcile_full, record_tick, refresh_meta, sync_activity, sync_catalog, sync_events, sync_incremental, sync_profile

logger = logging.getLogger(__name__)

# Defaults; events, incremental and full follow each source's own frequency fields.
INTERVALS = {
    SyncKind.META: timedelta(hours=24),
    SyncKind.EVENTS: timedelta(minutes=5),
    SyncKind.INCREMENTAL: timedelta(hours=1),
    SyncKind.FULL: timedelta(hours=24),
    SyncKind.ACTIVITY: timedelta(hours=6),
    SyncKind.METRICS: timedelta(hours=6),
    SyncKind.PROFILE: timedelta(hours=6),
    SyncKind.CATALOG: timedelta(hours=1),
}
# A failed job is retried on a later tick, but not more often than this.
RETRY_FLOOR = timedelta(minutes=15)
ABANDONED_AFTER = timedelta(minutes=30)
STALE_AFTER = timedelta(minutes=30)
SYNC_RUN_RETENTION = timedelta(days=180)
# Allows a small scheduling lag so a 5-minute job is not skipped every other tick.
TICK_SLACK = timedelta(seconds=30)


def interval(source, kind):
    if kind == SyncKind.EVENTS:
        return timedelta(minutes=source.events_every_minutes)
    if kind == SyncKind.INCREMENTAL:
        return timedelta(minutes=source.incremental_every_minutes)
    if kind == SyncKind.FULL:
        return timedelta(hours=source.full_every_hours)
    return INTERVALS[kind]


def last_run(source, kind, status=None):
    runs = SyncRun.objects.filter(source=source, kind=kind)
    if status:
        runs = runs.filter(status=status)
    return runs.order_by("-started_at").first()


def is_due(source, kind, now):
    if kind == SyncKind.FULL and (source.reconcile_requested or source.full_cursor):
        return True
    every = interval(source, kind)
    success = last_run(source, kind, SyncRun.Status.SUCCEEDED)
    if success and now - success.started_at + TICK_SLACK < every:
        return False
    attempt = last_run(source, kind)
    return attempt is None or attempt.status == SyncRun.Status.SUCCEEDED or now - attempt.started_at + TICK_SLACK >= min(every, RETRY_FLOOR)


def is_stale(source, now):
    """No successful event pull for 30 minutes (IPI-SYNC-07)."""
    if not source.supports("events"):
        return False
    success = last_run(source, SyncKind.EVENTS, SyncRun.Status.SUCCEEDED)
    return success is None or now - success.started_at > STALE_AFTER


def jobs(source):
    yield SyncKind.META, lambda client: refresh_meta(source, client)
    if source.supports("events"):
        yield SyncKind.EVENTS, lambda client: sync_events(source, client)
    if source.supports("accounts"):
        yield SyncKind.INCREMENTAL, lambda client: sync_incremental(source, client)
        yield SyncKind.FULL, lambda client: reconcile_full(source, client)
    if source.supports("activity"):
        yield SyncKind.ACTIVITY, lambda client: sync_activity(source, client)
    if source.supports("profile"):
        yield SyncKind.PROFILE, lambda client: sync_profile(source, client)
    if source.catalog_base_url:
        yield SyncKind.CATALOG, lambda client: sync_catalog(source, client)
    yield SyncKind.METRICS, lambda client: compute_metrics(source)


def run_due(now=None, client_factory=ProducerClient):
    now = now or timezone.now()
    SyncRun.objects.filter(status=SyncRun.Status.RUNNING, started_at__lt=now - ABANDONED_AFTER).update(
        status=SyncRun.Status.FAILED, error_code="abandoned", finished_at=now
    )
    sources = list(enabled_sources())
    if sources:
        note_signing_key()
    for source in sources:
        problem = destination_problem(source.base_url)
        if problem:
            alert(source, AlertNotice.Kind.DESTINATION, problem, now)
            record_tick(source, False)
        elif source.circuit_open_until and source.circuit_open_until > now:
            logger.warning("integrations.skipped source=%s reason=circuit_open", source.slug)
        else:
            try:
                with leased(source, now), client_factory(source) as client:
                    record_tick(source, _run_source(source, client, now))
            except SourceBusy:
                logger.info("integrations.skipped source=%s reason=busy", source.slug)
        if source.enabled and is_stale(source, now):
            alert(source, AlertNotice.Kind.STALE, "No successful event pull for 30 minutes.", now)
    pruned, _ = SyncRun.objects.filter(started_at__lt=now - SYNC_RUN_RETENTION).delete()
    if pruned:
        logger.info("integrations.pruned sync_runs=%s", pruned)


def note_signing_key():
    """Audit the first tick that signs with a new `kid`, so every rotation leaves a record (brief 9.2)."""
    key_id = AssertionSigner.from_settings().key_id
    path = f"integrations:kid:{key_id}"
    last = AuditEvent.objects.filter(action=AuditEvent.Action.INTEGRATION_KEY).order_by("-created_at").first()
    if last is None or last.path != path:
        audit(AuditEvent.Action.INTEGRATION_KEY, username="system", path=path)


def _producer_down(exc):
    return isinstance(exc, ProducerError) and (exc.status is None or exc.status >= 500 or exc.status == 429)


def _run_source(source, client, now):
    """Run the due jobs; True when none failed. An outage ends the tick, any other failure only its job."""
    succeeded = True
    for kind, job in jobs(source):
        if source.meta_checked_at is None and kind != SyncKind.META:
            return False
        if not is_due(source, kind, now):
            continue
        # IPI-SYNC-06: after `cursor_expired`, events wait until a full reconciliation succeeds.
        if kind == SyncKind.EVENTS and source.reconcile_requested and source.supports("accounts"):
            continue
        if SyncRun.objects.filter(source=source, kind=kind, status=SyncRun.Status.RUNNING).exists():
            continue
        try:
            job(client)
        except Exception as exc:  # already recorded and logged by `tracked`
            succeeded = False
            if _producer_down(exc) or kind == SyncKind.META:
                return False
    return succeeded
