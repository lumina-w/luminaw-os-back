"""Read services over the replica for the rest of Lúmina OS (brief phase 5, section 14).

Callers apply their own role checks: these functions read, they never authorize.
They never call a producer (IPI-SYNC-05). What the replica does not know is
`None`, never zero, and every answer says how fresh it is, so a sync failure is
never shown as "no accounts" or "no activity".
"""

from django.db.models import Count, Q
from django.utils import timezone

from integrations.models import ProductCatalog, ProductProfile, ProductSource, SyncKind, SyncRun
from integrations.scheduler import is_stale

# The `capabilities` enum of contract 1.1.0 (`/meta`).
CONTRACT_CAPABILITIES = ("accounts", "events", "activity", "plans", "subscriptions", "payments", "contacts", "organizations", "profile")


class Health:
    DISABLED = "disabled"
    PENDING = "pending"
    HEALTHY = "healthy"
    STALE = "stale"
    DEGRADED = "degraded"
    CIRCUIT_OPEN = "circuit_open"
    RECONCILING = "reconciling"


def _last_success(source, kinds):
    run = SyncRun.objects.filter(source=source, kind__in=kinds, status=SyncRun.Status.SUCCEEDED).order_by("-started_at").first()
    return run.started_at if run else None


def source_health(source, now=None):
    """Technical state of one integration, separate from the product's own operational state."""
    now = now or timezone.now()
    as_of = _last_success(source, [SyncKind.EVENTS, SyncKind.INCREMENTAL, SyncKind.FULL])
    stale = is_stale(source, now) if source.enabled else False
    if not source.enabled:
        state = Health.DISABLED
    elif source.meta_checked_at is None or as_of is None:
        state = Health.PENDING
    elif source.circuit_open_until and source.circuit_open_until > now:
        state = Health.CIRCUIT_OPEN
    elif stale:
        state = Health.STALE
    elif source.reconcile_requested or source.full_cursor:
        state = Health.RECONCILING
    elif source.consecutive_failures:
        state = Health.DEGRADED
    else:
        state = Health.HEALTHY
    return {
        "state": state,
        "data_as_of": as_of,
        "lag": (now - as_of) if as_of else None,
        "stale": stale,
        "contract_version": source.contract_version or None,
        "capabilities": list(source.capabilities),
    }


ACTIVITY_TREND_DAYS = 30


def product_commercial_snapshot(product, now=None):
    """What Lúmina OS knows about one product, with its freshness. None when no source feeds it."""
    source = ProductSource.objects.filter(product=product).order_by("-enabled", "pk").first()
    if source is None:
        return None
    health = source_health(source, now)
    synced = health["data_as_of"] is not None
    accounts = None
    if synced and source.supports("accounts"):
        accounts = source.accounts.aggregate(
            total=Count("id", filter=Q(erased=False) & ~Q(status="deleted")),
            active=Count("id", filter=Q(erased=False, status="active")),
            deleted=Count("id", filter=Q(erased=True) | Q(status="deleted")),
        )
    trend = list(source.activity.order_by("-date")[:ACTIVITY_TREND_DAYS]) if source.supports("activity") else []
    activity = trend[0] if trend else None
    profile = ProductProfile.objects.filter(source=source).first() if source.supports("profile") else None
    catalog = ProductCatalog.objects.filter(source=source).first() if source.catalog_base_url else None
    return {
        "source": source.slug,
        "health": health,
        "accounts": accounts,
        "activity": activity,
        # Oldest first, at most ACTIVITY_TREND_DAYS days, as the producer aggregated them.
        "activity_trend": trend[::-1],
        "profile": profile,
        "catalog": catalog,
        # Data from these resources is not offered by the producer: unknown, not zero.
        "unsupported": sorted(set(CONTRACT_CAPABILITIES) - set(source.capabilities)),
    }
