"""Create notifications and hand the urgent ones to the push queue."""

import logging

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q

from governance.roles import GROUP_OF_ROLE, OSRole
from notifications import webpush
from notifications.models import Notification, PushSubscription

logger = logging.getLogger(__name__)

DEFAULT_LANGUAGE = "es"

# Text a device shows for a push. In the app the front localizes `kind` and `params` itself.
TITLES = {
    Notification.Kind.TASK_ASSIGNED: {"en": "New task", "es": "Nueva tarea"},
    "task.assigned.urgent": {"en": "Urgent task", "es": "Tarea urgente"},
    Notification.Kind.APPROVAL_REQUESTED: {"en": "Approval requested", "es": "Aprobación pendiente"},
    Notification.Kind.OBJECTIVE_REPORTED: {"en": "Objective reported", "es": "Objetivo reportado"},
}


def owners(exclude=None):
    """Active people who hold the owner role. Agents never receive notifications."""
    users = get_user_model().objects.filter(Q(is_superuser=True) | Q(groups__name=GROUP_OF_ROLE[OSRole.OWNER]), is_active=True, os_agent__isnull=True)
    if exclude is not None:
        users = users.exclude(pk=exclude.pk)
    return users.distinct().order_by("pk")


def is_person(user):
    return user is not None and user.is_active and not hasattr(user, "os_agent")


def notify(recipient, kind, *, params=None, object_type="", object_id=None, urgent=False):
    """Store the notification; an urgent one is also pushed to the recipient's devices once the transaction commits."""
    notification = Notification.objects.create(recipient=recipient, kind=kind, params=params or {}, object_type=object_type, object_id=object_id, urgent=urgent)
    if urgent and webpush.is_configured():
        transaction.on_commit(lambda: queue_push(notification))
    return notification


def queue_push(notification):
    from notifications.tasks import push

    for subscription_id in PushSubscription.objects.filter(user_id=notification.recipient_id).values_list("pk", flat=True):
        try:
            push.defer(notification_id=notification.pk, subscription_id=subscription_id)
        except Exception:
            logger.error("notifications.push_enqueue_failed notification=%s", notification.pk)


def language_of(user):
    profile = getattr(user, "person_profile", None)
    return (getattr(profile, "language", "") or DEFAULT_LANGUAGE) if profile is not None else DEFAULT_LANGUAGE


def message(notification):
    """(title, body) for a device notification, in the recipient's language."""
    language = language_of(notification.recipient)
    key = notification.kind
    if key == Notification.Kind.TASK_ASSIGNED and notification.urgent:
        key = "task.assigned.urgent"
    titles = TITLES.get(key, {})
    title = titles.get(language) or titles.get("en") or notification.kind
    params = notification.params
    if notification.kind == Notification.Kind.APPROVAL_REQUESTED:
        body = f"{params.get('requested_by', '')}: {params.get('label') or params.get('resource', '')}".strip(": ")
    else:
        body = params.get("title", "")
    return title, body[:240]


def payload(notification):
    title, body = message(notification)
    return {
        "id": notification.pk,
        "kind": notification.kind,
        "title": title,
        "body": body,
        "object_type": notification.object_type,
        "object_id": notification.object_id,
    }
