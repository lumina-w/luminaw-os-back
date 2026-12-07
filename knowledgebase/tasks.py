from procrastinate.contrib.django import app

from work.tasks import WORK_QUEUE

from knowledgebase import services


@app.periodic(cron="30 9 * * *", periodic_id="knowledgebase-daily")
@app.task(name="knowledgebase.daily", queue=WORK_QUEUE, queueing_lock="knowledgebase-daily")
def daily(timestamp: int = 0):
    """04:30 Colombia time, after the GitHub docs index: rebuild the knowledge index, check freshness and entries without a department."""
    services.sync()
    services.check_freshness()
    services.check_classification()
