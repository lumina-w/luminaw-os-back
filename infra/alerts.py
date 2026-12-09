"""Open an operations alert once per condition, raise its task, and resolve it when the condition clears."""

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from work.engine import spawn
from work.events import publish
from work.models import Priority, Task

from infra.models import Alert

DEPARTMENT = {
    Alert.Kind.DOWNTIME: "operations",
    Alert.Kind.CERTIFICATE: "operations",
    Alert.Kind.DOMAIN: "operations",
    Alert.Kind.DEPLOYMENT: "engineering",
    Alert.Kind.CREDENTIAL: "operations",
    Alert.Kind.RENEWAL: "finance",
    Alert.Kind.DESIGN: "design",
    Alert.Kind.SECURITY: "engineering",
    Alert.Kind.STANDARDS: "engineering",
    Alert.Kind.BACKUP: "operations",
    Alert.Kind.VULNERABILITY: "engineering",
    Alert.Kind.COMPLIANCE: "operations",
    Alert.Kind.CONSUMPTION: "operations",
}
PRIORITY = {"critical": Priority.CRITICAL, "high": Priority.HIGH, "medium": Priority.MEDIUM, "low": Priority.LOW}


def owner_user():
    """The person who receives alert tasks: the first active owner."""
    User = get_user_model()
    return User.objects.filter(Q(is_superuser=True) | Q(groups__name="os-owner"), is_active=True).order_by("pk").first()


def raise_alert(key, kind, title, *, severity="medium", detail="", product=None, resource=None):
    """Return (alert, created). A new alert raises a task for the owner and publishes infra.alert_opened."""
    with transaction.atomic():
        alert = Alert.objects.select_for_update().filter(key=key, resolved_at=None).first()
        if alert is not None:
            changed = alert.detail != detail[:500] or alert.severity != severity
            if changed:
                alert.detail, alert.severity = detail[:500], severity
                alert.save(update_fields=["detail", "severity"])
            return alert, False
        product_id = getattr(product, "pk", product)
        alert = Alert.objects.create(key=key, kind=kind, title=title[:200], severity=severity, detail=detail[:500], product_id=product_id, resource=resource)
        alert.task = spawn(
            title=title[:200],
            description=detail,
            department=DEPARTMENT.get(kind, "operations"),
            product_id=product_id,
            priority=PRIORITY.get(severity, Priority.MEDIUM),
            assignee=owner_user(),
        )
        alert.save(update_fields=["task"])
        publish("infra.alert_opened", source="infra", instance=alert, product=product_id, payload={"kind": kind, "title": alert.title, "severity": severity})
    return alert, True


def resolve_alert(key, note=""):
    alert = Alert.objects.filter(key=key, resolved_at=None).select_related("task").first()
    if alert is None:
        return None
    alert.resolved_at = timezone.now()
    alert.save(update_fields=["resolved_at"])
    if alert.task_id and alert.task.status in (Task.Status.TODO, Task.Status.BLOCKED):
        alert.task.status, alert.task.completed_at = Task.Status.CANCELLED, alert.resolved_at
        alert.task.save(update_fields=["status", "completed_at", "updated_at"])
    return alert
