from django.utils import timezone
from procrastinate.contrib.django import app

from work.tasks import WORK_QUEUE

from finance import actions, services


@app.periodic(cron="30 13 * * *", periodic_id="finance-trm")
@app.task(name="finance.fetch_trm", queue=WORK_QUEUE, queueing_lock="finance-trm", retry=3)
def fetch_trm(timestamp: int = 0):
    """08:30 Colombia time, after the TRM of the day is published."""
    services.fetch_trm()


@app.periodic(cron="30 12 1 * *", periodic_id="finance-monthly-report")
@app.task(name="finance.monthly_report", queue=WORK_QUEUE, queueing_lock="finance-monthly-report")
def monthly_report(timestamp: int = 0):
    """The 1st of each month, 07:30 Colombia time: the report of the month that just ended."""
    previous = services.shift_month(services.month_start(timezone.localdate()), -1)
    actions.compose(previous)
