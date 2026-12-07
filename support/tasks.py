from procrastinate.contrib.django import app

from work.tasks import WORK_QUEUE

from support import services


@app.periodic(cron="*/10 * * * *", periodic_id="support-frequent")
@app.task(name="support.check_frequent", queue=WORK_QUEUE, queueing_lock="support-frequent")
def check_frequent(timestamp: int = 0):
    """Every 10 minutes: missed service levels, and the cancellations the products reported."""
    services.check_service_levels()
    services.open_cancellations()


@app.periodic(cron="50 11 * * *", periodic_id="support-churn")
@app.task(name="support.churn_risk", queue=WORK_QUEUE, queueing_lock="support-churn")
def churn_risk(timestamp: int = 0):
    """06:50 Colombia time: the churn risk of every customer."""
    services.compute_churn_risk()
