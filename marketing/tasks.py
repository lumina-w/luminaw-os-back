from procrastinate.contrib.django import app

from work.tasks import WORK_QUEUE

from marketing import services


@app.periodic(cron="*/10 * * * *", periodic_id="marketing-publish")
@app.task(name="marketing.publish_due", queue=WORK_QUEUE, queueing_lock="marketing-publish")
def publish_due(timestamp: int = 0):
    """Every 10 minutes: publish the approved pieces whose time came."""
    services.publish_due()
