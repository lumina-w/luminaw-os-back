"""Read services for the office, the product detail and the platform pages."""

from collections import defaultdict
from decimal import Decimal

from django.db.models import Count, Sum
from django.utils import timezone

from hub.models import Dependency, Repository
from work.models import Run

from infra.checks import behind
from infra.models import Alert, DesignSystem, Subscription


def open_alert_counts():
    return {row["severity"]: row["total"] for row in Alert.objects.filter(resolved_at=None).values("severity").annotate(total=Count("id"))}


def money(value):
    return str(Decimal(value or 0).quantize(Decimal("0.01")))


def cost_summary(now=None):
    """Monthly operating cost per currency and category, plus this month's AI cost per agent (USD)."""
    now = timezone.localtime(now or timezone.now())
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    per_currency, per_category, per_product = defaultdict(Decimal), defaultdict(lambda: defaultdict(Decimal)), defaultdict(lambda: defaultdict(Decimal))
    for subscription in Subscription.objects.filter(active=True).select_related("product"):
        if subscription.period == Subscription.Period.USAGE:
            continue
        monthly = subscription.monthly_amount
        per_currency[subscription.currency] += monthly
        per_category[subscription.category][subscription.currency] += monthly
        per_product[subscription.product.name if subscription.product_id else ""][subscription.currency] += monthly
    ai = (
        Run.objects.filter(started_at__gte=month_start)
        .exclude(agent=None)
        .values("agent__name")
        .annotate(cost=Sum("cost_usd"), runs=Count("id"))
        .order_by("-cost")
    )
    ai_total = sum((row["cost"] or Decimal(0) for row in ai), Decimal(0))
    return {
        "month": month_start.date().isoformat(),
        "subscriptions_monthly": {currency: money(total) for currency, total in per_currency.items()},
        "by_category": {category: {c: money(v) for c, v in totals.items()} for category, totals in per_category.items()},
        "by_product": {product or None: {c: money(v) for c, v in totals.items()} for product, totals in per_product.items()},
        "ai_cost_usd": money(ai_total),
        "ai_by_agent": [{"agent": row["agent__name"], "runs": row["runs"], "cost_usd": money(row["cost"])} for row in ai],
    }


def design_consumers():
    systems = []
    for system in DesignSystem.objects.all():
        consumers = [
            {
                "repository": dependency.repository.full_name,
                "product": dependency.repository.product.name if dependency.repository.product_id else None,
                "version": dependency.version,
                "behind": bool(system.latest_version) and behind(dependency.version, system.latest_version),
            }
            for dependency in Dependency.objects.filter(name=system.package).select_related("repository__product")
        ]
        systems.append((system, consumers))
    return systems


def engineering_overview():
    """Per repository: open PRs, CI, latest release and the standards and design system versions it uses."""
    packages = {system.package: system for system in DesignSystem.objects.all()}
    versions = defaultdict(dict)
    for dependency in Dependency.objects.filter(name__in=packages):
        versions[dependency.repository_id][dependency.name] = dependency.version
    rows = []
    for repo in Repository.objects.filter(archived=False).select_related("product"):
        rows.append(
            {
                "id": repo.pk,
                "repository": repo.full_name,
                "url": repo.html_url,
                "product": repo.product.name if repo.product_id else None,
                "product_id": repo.product_id,
                "open_prs": repo.open_pr_count,
                "ci_status": repo.ci_status,
                "ci_branch": repo.ci_branch,
                "latest_release": repo.latest_release,
                "packages": [
                    {"name": packages[name].name, "kind": packages[name].kind, "version": version, "latest": packages[name].latest_version, "behind": behind(version, packages[name].latest_version)}
                    for name, version in sorted(versions[repo.pk].items())
                ],
            }
        )
    return rows
