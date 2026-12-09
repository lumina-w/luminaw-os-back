"""Availability and response time from the kept checks, and the backup state of each resource."""

from datetime import timedelta

from django.utils import timezone

from infra.models import Resource, ResourceCheck, RestoreDrill

WINDOWS = {"day": timedelta(days=1), "week": timedelta(days=7), "month": timedelta(days=30)}


def percentile(values, share):
    if not values:
        return None
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(round(share * (len(ordered) - 1))))]


def availability(resource, now=None):
    now = now or timezone.now()
    since = now - WINDOWS["month"]
    checks = list(ResourceCheck.objects.filter(resource=resource, checked_at__gte=since).values_list("checked_at", "status", "response_ms"))
    result = {}
    for name, span in WINDOWS.items():
        window = [status for at, status, _ in checks if at >= now - span]
        result[name] = round(sum(status == Resource.Status.UP for status in window) * 100 / len(window), 2) if window else None
    times = [ms for at, _, ms in checks if ms is not None and at >= now - WINDOWS["week"]]
    result["avg_ms_week"] = round(sum(times) / len(times)) if times else None
    result["p95_ms_week"] = percentile(times, 0.95)
    result["checks_month"] = len(checks)
    return result


def backup_state(resource, now=None):
    now = now or timezone.now()
    if not (resource.backup_every_hours or resource.restore_drill_every_days):
        return None
    drill = RestoreDrill.objects.filter(resource=resource).order_by("-performed_at").first()
    backup_ok = None
    if resource.backup_every_hours:
        backup_ok = bool(resource.last_backup_at and now - resource.last_backup_at <= timedelta(hours=resource.backup_every_hours * 1.5))
    passed = RestoreDrill.objects.filter(resource=resource, outcome=RestoreDrill.Outcome.PASSED).order_by("-performed_at").first()
    drill_due = None
    if resource.restore_drill_every_days:
        drill_due = (passed.performed_at + timedelta(days=resource.restore_drill_every_days)).date().isoformat() if passed else now.date().isoformat()
    return {
        "every_hours": resource.backup_every_hours, "last_backup_at": resource.last_backup_at, "backup_ok": backup_ok,
        "last_drill": {"at": drill.performed_at, "outcome": drill.outcome} if drill else None, "drill_due": drill_due,
    }


def overview(now=None):
    now = now or timezone.now()
    return [
        {
            "id": resource.pk, "name": resource.name, "product": resource.product.name if resource.product_id else None,
            "environment": resource.environment, "kind": resource.kind, "status": resource.status,
            "availability": availability(resource, now) if resource.url else None, "backup": backup_state(resource, now),
        }
        for resource in Resource.objects.select_related("product")
    ]
