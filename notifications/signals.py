"""Notify people of what other modules create, without those modules knowing about notifications."""

from django.db.models.signals import post_init, post_save
from django.dispatch import receiver

from notifications import services
from notifications.models import Notification
from work.models import Event, Priority, Task

URGENT_PRIORITIES = {Priority.HIGH, Priority.CRITICAL}


@receiver(post_init, sender=Task)
def remember_assignee(sender, instance, **kwargs):
    instance._notified_assignee_id = instance.assignee_id


@receiver(post_save, sender=Task)
def task_assigned(sender, instance, created, raw=False, **kwargs):
    """A person who gets an open task, new or reassigned to them, unless they gave it to themselves."""
    previous = getattr(instance, "_notified_assignee_id", None)
    instance._notified_assignee_id = instance.assignee_id
    if raw or instance.assignee_id is None or (not created and previous == instance.assignee_id):
        return
    if instance.status not in Task.OPEN or instance.assignee_id == instance.created_by_id:
        return
    assignee = instance.assignee
    if not services.is_person(assignee):
        return
    services.notify(
        assignee,
        Notification.Kind.TASK_ASSIGNED,
        params={"title": instance.title, "priority": instance.priority},
        object_type="task",
        object_id=instance.pk,
        urgent=instance.priority in URGENT_PRIORITIES,
    )


@receiver(post_save, sender=Event)
def event_published(sender, instance, created, raw=False, **kwargs):
    """Approval requests and objective reports reach every owner at once."""
    if raw or not created:
        return
    if instance.name == "approval.requested":
        actor = instance.actor
        params = {
            "resource": instance.payload.get("resource", ""),
            "action": instance.payload.get("action", ""),
            "label": instance.payload.get("label", ""),
            "requested_by": actor.get_username() if actor is not None else "",
        }
        for owner in services.owners(exclude=actor):
            services.notify(owner, Notification.Kind.APPROVAL_REQUESTED, params=params, object_type="approval", object_id=instance.object_id, urgent=True)
    elif instance.name == "objective.reported":
        for owner in services.owners():
            services.notify(owner, Notification.Kind.OBJECTIVE_REPORTED, params={"title": instance.payload.get("title", "")}, object_type="objective", object_id=instance.object_id, urgent=True)
