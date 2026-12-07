from procrastinate.contrib.django import app

from orchestration.claude import worker_agent
from work import engine
from work.models import Department, Task
from work.tasks import WORK_QUEUE

from commercial import services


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


@app.task(name="commercial.lead_first_touch", queue=WORK_QUEUE)
def lead_first_touch(lead_id: int):
    from commercial import outreach

    outreach.first_touch(lead_id)


@app.periodic(cron="0 13-22 * * 1-5", periodic_id="commercial-lead-follow-ups")
@app.task(name="commercial.lead_follow_ups", queue=WORK_QUEUE, queueing_lock="commercial-lead-follow-ups")
def lead_follow_ups(timestamp: int = 0):
    """Hourly on weekdays, 08:00 to 17:00 Colombia time."""
    from commercial import outreach

    outreach.follow_ups()


@app.task(name="commercial.whatsapp_reply", queue=WORK_QUEUE)
def whatsapp_reply(contact_id: int):
    from commercial import sales_chat

    sales_chat.reply(contact_id)


def queue_whatsapp_reply(contact_id):
    """Answer a contact a few seconds from now; messages that arrive meanwhile share the same reply."""
    from procrastinate.exceptions import AlreadyEnqueued

    from commercial.whatsapp import REPLY_DELAY

    try:
        whatsapp_reply.configure(
            lock=f"whatsapp-contact-{contact_id}",
            queueing_lock=f"whatsapp-reply-{contact_id}",
            schedule_in={"seconds": REPLY_DELAY},
        ).defer(contact_id=contact_id)
    except AlreadyEnqueued:
        pass
