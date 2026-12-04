from procrastinate import RetryStrategy
from procrastinate.contrib.django import app

from integrations.scheduler import run_due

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
