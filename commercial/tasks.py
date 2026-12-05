from procrastinate.contrib.django import app

from orchestration.claude import worker_agent
from work import engine
from work.models import Department, Task
from work.tasks import WORK_QUEUE

from . import services


@app.periodic(cron="0 12 * * *", periodic_id="commercial-renewal-reminders")
@app.task(name="commercial.renewal_reminders", queue=WORK_QUEUE, queueing_lock="commercial-renewal-reminders")
def renewal_reminders(timestamp: int = 0):
    """07:00 Colombia time."""
    services.renewal_reminders()


@app.periodic(cron="0 13 * * 1-5", periodic_id="commercial-followups")
@app.task(name="commercial.followups", queue=WORK_QUEUE, queueing_lock="commercial-followups")
def followups(timestamp: int = 0):
    """Weekdays 08:00 Colombia time, only when a commercial agent is registered: queues its drafting task."""
    if worker_agent("commercial") is None or Task.objects.filter(action="agents.commercial_followups", status__in=[Task.Status.QUEUED, Task.Status.RUNNING]).exists():
        return
    engine.spawn(title="Draft today's commercial follow-ups", department=Department.COMMERCIAL, action="agents.commercial_followups", assignee=None)
