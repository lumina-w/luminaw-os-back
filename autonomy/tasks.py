from django.utils import timezone
from procrastinate.contrib.django import app

from finance.services import month_start, shift_month
from work.tasks import WORK_QUEUE

from autonomy import costs, services


@app.periodic(cron="15 12 * * *", periodic_id="autonomy-daily")
@app.task(name="autonomy.daily", queue=WORK_QUEUE, queueing_lock="autonomy-daily")
def daily(timestamp: int = 0):
    """07:15 Colombia time: lower agents that stopped meeting their level, AI budget alerts, and on the 1st the scorecards of the month that ended."""
    today = timezone.localdate()
    services.guard(today)
    costs.check_budgets(today)
    if today.day == 1:
        services.snapshot(shift_month(month_start(today), -1))
