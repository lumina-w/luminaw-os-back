"""The integrations catalog (stage 3.5): scopes, health, rate and consumption limits, and the credential each
one uses with its rotation date. Consumption near the limit raises an alert."""

from decimal import Decimal

from django.db.models import Sum
from django.utils import timezone

from infra.alerts import raise_alert, resolve_alert
from infra.models import Alert, Credential
from work.models import Run

from hub.models import Integration

WARN_SHARE = Decimal("0.8")


def month_start(now=None):
    return timezone.localtime(now).replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def refresh_consumption(now=None):
    """Anthropic's use is the cost of this month's agent runs; other integrations are updated by hand."""
    now = now or timezone.now()
    spent = Run.objects.filter(started_at__gte=month_start(now)).aggregate(total=Sum("cost_usd"))["total"] or Decimal(0)
    Integration.objects.filter(kind=Integration.Kind.ANTHROPIC).update(consumption_used=spent, consumption_unit="USD", consumption_updated_at=now)


def share(integration):
    if not integration.consumption_limit:
        return None
    return (integration.consumption_used / integration.consumption_limit).quantize(Decimal("0.0001"))


def check_consumption(now=None):
    refresh_consumption(now)
    for integration in Integration.objects.filter(enabled=True):
        key, used = f"consumption:{integration.pk}", share(integration)
        if used is not None and used >= WARN_SHARE:
            raise_alert(
                key, Alert.Kind.CONSUMPTION, f"{integration.name} at {used * 100:.0f}% of its monthly limit",
                severity="high" if used >= 1 else "medium",
                detail=f"{integration.consumption_used} of {integration.consumption_limit} {integration.consumption_unit}.", product=integration.product_id,
            )
        else:
            resolve_alert(key)


def catalog():
    credentials = {credential.location: credential for credential in Credential.objects.all()}
    today = timezone.localdate()
    rows = []
    for integration in Integration.objects.select_related("product"):
        credential = credentials.get(integration.credential_ref)
        due = credential.rotation_due if credential else None
        used = share(integration)
        rows.append(
            {
                "id": integration.pk, "name": integration.name, "kind": integration.kind, "product": integration.product.name if integration.product_id else None,
                "enabled": integration.enabled, "scopes": integration.scopes, "health": integration.health, "health_detail": integration.health_detail,
                "last_checked_at": integration.last_checked_at, "rate_limit_remaining": integration.rate_limit_remaining, "rate_limit_reset_at": integration.rate_limit_reset_at,
                "consumption": {"limit": integration.consumption_limit, "used": integration.consumption_used, "unit": integration.consumption_unit, "share": float(used) if used is not None else None},
                "credential": {"name": credential.name, "location": credential.location, "rotated_at": credential.rotated_at, "rotation_due": due, "overdue": bool(due and due < today)} if credential else None,
                "credential_ref": integration.credential_ref,
            }
        )
    return rows
