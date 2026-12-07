from procrastinate.contrib.django import app

from work.tasks import WORK_QUEUE

from security import services


@app.periodic(cron="30 11 * * *", periodic_id="security-daily")
@app.task(name="security.check_daily", queue=WORK_QUEUE, queueing_lock="security-daily")
def check_daily(timestamp: int = 0):
    """06:30 Colombia time: vulnerabilities from GitHub, deadlines, dependency policy, access reviews and legal notices."""
    services.run_daily()
