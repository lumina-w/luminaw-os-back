from procrastinate.contrib.django import app

from work.tasks import WORK_QUEUE

from engineering import services


@app.periodic(cron="15 11 * * *", periodic_id="engineering-standards")
@app.task(name="engineering.check_standards", queue=WORK_QUEUE, queueing_lock="engineering-standards")
def check_standards(timestamp: int = 0):
    """06:15 Colombia time: dev-standards conformance and drift alerts."""
    services.check_standards()
