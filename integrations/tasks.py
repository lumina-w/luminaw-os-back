import logging

from procrastinate import RetryStrategy
from procrastinate.contrib.django import app

from integrations.client import ProducerClient, ProducerError
from integrations.models import ProductSource
from integrations.scheduler import run_due
from integrations.sync import SourceBusy, leased, refresh_meta, sync_activity, sync_catalog, sync_events, sync_incremental, sync_profile

logger = logging.getLogger(__name__)

SYNC_QUEUE = "sync"


@app.periodic(cron="*/5 * * * *", periodic_id="integrations-sync-due")
@app.task(
    name="integrations.sync_due",
    queue=SYNC_QUEUE,
    queueing_lock="integrations-sync-due",
    retry=RetryStrategy(max_attempts=3, wait=30),
)
def sync_due(timestamp: int):
    """Run the due pulls of every enabled source; per-source failures are recorded in `SyncRun`, not raised."""
    run_due()


def pull(source):
    """Pull every capability of one source now. Raises SourceBusy, ProducerError or OSError."""
    with leased(source), ProducerClient(source) as client:
        if source.meta_checked_at is None:
            refresh_meta(source, client)
        for capability, job in (
            ("events", sync_events),
            ("accounts", sync_incremental),
            ("activity", sync_activity),
            ("profile", sync_profile),
        ):
            if source.supports(capability):
                job(source, client)
        if source.catalog_base_url:
            sync_catalog(source, client)


@app.task(name="integrations.refresh_source", queue=SYNC_QUEUE)
def refresh_source(source_id: int):
    """On-demand pull of one source (product page refresh). A busy or failing source is left to the next tick."""
    source = ProductSource.objects.filter(pk=source_id, enabled=True).first()
    if source is None:
        return
    try:
        pull(source)
    except SourceBusy:
        logger.info("integrations.refresh skipped source=%s reason=busy", source.slug)
    except (ProducerError, OSError):
        logger.warning("integrations.refresh failed source=%s", source.slug)
