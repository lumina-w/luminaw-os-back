from procrastinate.contrib.django import app

from work.tasks import WORK_QUEUE

from infra import checks


@app.periodic(cron="*/10 * * * *", periodic_id="infra-frequent")
@app.task(name="infra.check_frequent", queue=WORK_QUEUE, queueing_lock="infra-frequent")
def check_frequent(timestamp: int = 0):
    """Uptime and provider status of every monitored resource."""
    checks.run_frequent()


@app.periodic(cron="0 6 * * *", periodic_id="infra-daily")
@app.task(name="infra.check_daily", queue=WORK_QUEUE, queueing_lock="infra-daily")
def check_daily(timestamp: int = 0):
    """Certificates, domains, credential rotation, renewals and design system drift."""
    checks.run_daily()
