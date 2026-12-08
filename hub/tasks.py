from procrastinate.contrib.django import app

from work.tasks import WORK_QUEUE

from hub.sync import sync_github, sync_product_sources
from hub.webhooks import reconcile_runs


@app.periodic(cron="*/15 * * * *", periodic_id="hub-refresh")
@app.task(name="hub.refresh", queue=WORK_QUEUE, queueing_lock="hub-refresh")
def refresh(timestamp: int = 0):
    """Product source integrations, the GitHub snapshot (repositories, PRs, CI, alerts, dependencies) and agent runs."""
    sync_product_sources()
    sync_github()
    reconcile_runs()


@app.periodic(cron="45 11 * * *", periodic_id="hub-consumption")
@app.task(name="hub.check_consumption", queue=WORK_QUEUE, queueing_lock="hub-consumption")
def check_consumption(timestamp: int = 0):
    """06:45 Colombia time: integrations near their monthly limit."""
    from hub.catalog import check_consumption as run

    run()


@app.task(name="hub.answer_message", queue=WORK_QUEUE)
def answer_message(message_id: int):
    """A worker agent answers what someone wrote to it in the virtual office."""
    from hub.office import reply

    reply(message_id)
