"""Product intelligence read from the replica (never from a producer) and from engineering history."""

from collections import defaultdict
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal

from django.db.models import Q
from django.utils import timezone

from engineering.models import Deployment, Release
from finance.services import month_start, shift_month
from integrations.models import ActivityDaily, ExternalAccount, ProductCatalog, ProductSource

from product_intel.models import RoadmapItem

TREND_DAYS = 90
COHORT_MONTHS = 6
LOST = ("canceled", "cancelled", "expired")


def ratio(part, whole):
    if not whole:
        return None
    return float((Decimal(part) / Decimal(whole)).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP))


def _source(product):
    return ProductSource.objects.filter(product=product).order_by("-enabled", "pk").first()


def users(source):
    latest = ActivityDaily.objects.filter(source=source).order_by("-date").first()
    if latest is None:
        return None
    return {
        "date": latest.date,
        "registered": latest.registered_users,
        "active_30d": latest.active_users_30d,
        "inactive_30d": max(latest.registered_users - latest.active_users_30d, 0),
        "dau": latest.active_users_1d,
        "wau": latest.active_users_7d,
        "mau": latest.active_users_30d,
        "new": latest.new_users,
        "stickiness": ratio(latest.active_users_1d, latest.active_users_30d),
        "active_share": ratio(latest.active_users_30d, latest.registered_users),
    }


def feature_adoption(source):
    """Share of the accounts active in 30 days that used each feature, from the latest day."""
    latest = ActivityDaily.objects.filter(source=source).order_by("-date").first()
    if latest is None:
        return []
    base = latest.active_accounts_30d
    rows = []
    for item in latest.features or []:
        used = item.get("active_accounts_30d")
        rows.append({"key": item.get("key", ""), "active_accounts_30d": used, "events_1d": item.get("events_1d"), "adoption": ratio(used, base) if used is not None else None})
    return sorted(rows, key=lambda row: (row["adoption"] is None, -(row["adoption"] or 0), row["key"]))


def _retained(account):
    return not account.erased and account.status not in ("deleted", "inactive") and account.deleted_at is None and account.current_subscription_status not in LOST


def retention(source, today=None):
    """Monthly cohorts by sign-up month: accounts created and the share still active and not canceled today."""
    today = today or timezone.localdate()
    first = shift_month(month_start(today), -(COHORT_MONTHS - 1))
    cohorts = defaultdict(lambda: [0, 0])
    for account in ExternalAccount.objects.filter(source=source, source_created_at__date__gte=first):
        key = month_start(timezone.localdate(account.source_created_at))
        cohorts[key][0] += 1
        cohorts[key][1] += _retained(account)
    rows, month = [], first
    while month <= month_start(today):
        created, kept = cohorts.get(month, (0, 0))
        rows.append({"month": month, "accounts": created, "retained": kept, "rate": ratio(kept, created)})
        month = shift_month(month, 1)
    return rows


def accounts(source):
    queryset = ExternalAccount.objects.filter(source=source).filter(erased=False).exclude(status="deleted")
    total = queryset.count()
    active = queryset.filter(status="active").count()
    by_plan = defaultdict(int)
    for code in queryset.filter(status="active").values_list("current_plan_code", flat=True):
        by_plan[code or ""] += 1
    canceled = queryset.filter(current_subscription_status__in=LOST).count()
    return {"total": total, "active": active, "inactive": total - active, "canceled_subscriptions": canceled, "by_plan": dict(sorted(by_plan.items()))}


def versions(product):
    """The latest release per repository and the last deployment per environment of the product's repositories."""
    releases = {}
    for release in Release.objects.filter(repository__product=product, prerelease=False).select_related("repository").order_by("published_at"):
        releases[release.repository.full_name] = {"tag": release.tag, "at": release.published_at, "url": release.url}
    environments = {}
    for deploy in Deployment.objects.filter(repository__product=product).select_related("repository").order_by("created_at"):
        environments[f"{deploy.repository.full_name}:{deploy.environment}"] = {
            "repository": deploy.repository.full_name, "environment": deploy.environment, "ref": deploy.ref, "status": deploy.status, "at": deploy.created_at,
        }
    return {"releases": releases, "environments": sorted(environments.values(), key=lambda row: (row["repository"], row["environment"]))}


def trend(source, days=TREND_DAYS, today=None):
    today = today or timezone.localdate()
    rows = ActivityDaily.objects.filter(source=source, date__gte=today - timedelta(days=days)).order_by("date")
    return [{"date": row.date, "dau": row.active_users_1d, "wau": row.active_users_7d, "mau": row.active_users_30d, "new": row.new_users, "registered": row.registered_users} for row in rows]


def roadmap_counts(product):
    counts = defaultdict(int)
    for status in RoadmapItem.objects.filter(product=product).values_list("status", flat=True):
        counts[status] += 1
    return dict(counts)


def product_intelligence(product, today=None):
    source = _source(product)
    catalog = ProductCatalog.objects.filter(source=source).first() if source else None
    return {
        "product": product.pk,
        "name": product.name,
        "source": source.slug if source else None,
        "plans": len(catalog.plans) if catalog else None,
        "features": len(catalog.features) if catalog else None,
        "roadmap": roadmap_counts(product),
        "versions": versions(product),
        "users": users(source) if source else None,
        "accounts": accounts(source) if source else None,
        "feature_adoption": feature_adoption(source) if source else [],
        "retention": retention(source, today) if source else [],
        "trend": trend(source, today=today) if source else [],
    }


def mark_released(item, release=None):
    item.status, item.release, item.released_at = RoadmapItem.Status.RELEASED, release, timezone.now()
    item.save(update_fields=["status", "release", "released_at"])
    return item
