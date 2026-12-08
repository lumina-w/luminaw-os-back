from django.utils import timezone
from procrastinate.contrib.django import app

from finance.services import month_start, shift_month
from work.tasks import WORK_QUEUE

from executive import services


@app.periodic(cron="45 12 * * *", periodic_id="executive-kpis")
@app.task(name="executive.refresh_kpis", queue=WORK_QUEUE, queueing_lock="executive-kpis")
def refresh_kpis(timestamp: int = 0):
    """07:45 Colombia time: this month's computed KPIs; on the 1st also the month that just ended, closed."""
    today = timezone.localdate()
    if today.day == 1:
        services.refresh(shift_month(month_start(today), -1))
    services.refresh(today)
