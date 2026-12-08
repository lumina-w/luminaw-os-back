import logging

from procrastinate.contrib.django import app
from procrastinate.exceptions import AlreadyEnqueued
from procrastinate import RetryStrategy
from django.conf import settings
from django.core.mail import send_mail

from work import engine

logger = logging.getLogger(__name__)

WORK_QUEUE = "work"


@app.task(name="work.notify_lead", queue=WORK_QUEUE, retry=RetryStrategy(max_attempts=3, wait=30))
def notify_lead(lead_id: int):
    """Send a notification without including personal data in the queue or email."""
    if settings.PUBLIC_LEAD_NOTIFICATION_EMAILS:
        send_mail("[Lúmina OS] New lead", f"A new lead is available in Lúmina OS (ID {lead_id}).", None, settings.PUBLIC_LEAD_NOTIFICATION_EMAILS)


@app.periodic(cron="* * * * *", periodic_id="work-tick")
@app.task(name="work.tick", queue=WORK_QUEUE, queueing_lock="work-tick")
def tick(timestamp: int):
    """Fire due schedules, dispatch new events to triggers and hand every due task to the queue."""
    for task_id in engine.tick():
        try:
            execute_task.configure(queueing_lock=f"work-task-{task_id}").defer(task_id=task_id)
        except AlreadyEnqueued:
            pass


@app.task(name="work.execute_task", queue=WORK_QUEUE)
def execute_task(task_id: int):
    engine.execute(task_id)
