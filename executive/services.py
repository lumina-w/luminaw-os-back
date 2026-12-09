from collections import defaultdict

from django.db.models import Count
from django.utils import timezone

from finance import services as finance
from governance.models import Approval
from hub.models import Repository
from infra.models import Alert, Incident, Resource
from infra.operations import availability
from integrations.models import ActivityDaily, ProductSource
from os_ui.models import Product, PublishState
from security.models import Vulnerability
from work.engine import TaskStateError
from work.models import Objective

from executive import metrics
from executive.models import KPI, Decision, KPIValue

HISTORY_MONTHS = 6


def refresh(month=None):
    """Store this month's value of every active computed KPI. Unknown values are not stored."""
    month = finance.month_start(month or timezone.localdate())
    stored = 0
    for kpi in KPI.objects.filter(active=True).exclude(metric="").select_related("product"):
        value = metrics.compute(kpi.metric, month, kpi.product)
        if value is None:
            continue
        KPIValue.objects.update_or_create(kpi=kpi, period=month, defaults={"value": value, "source": KPIValue.Source.COMPUTED})
        stored += 1
    return stored


def status(kpi, value):
    if value is None or kpi.target is None:
        return "no_target" if value is not None else "unknown"
    good = value >= kpi.target if kpi.direction == KPI.Direction.HIGHER else value <= kpi.target
    return "on_track" if good else "off_track"


def kpi_row(kpi, month):
    current = metrics.compute(kpi.metric, month, kpi.product) if kpi.computed else None
    if current is None:
        stored = KPIValue.objects.filter(kpi=kpi, period=month).first()
        current = stored.value if stored else None
    first = finance.shift_month(month, -(HISTORY_MONTHS - 1))
    history = {value.period: value.value for value in KPIValue.objects.filter(kpi=kpi, period__gte=first, period__lte=month)}
    if current is not None:
        history[month] = current
    return {
        "id": kpi.pk, "key": kpi.key, "name": kpi.name, "unit": kpi.unit, "direction": kpi.direction, "product": kpi.product.name if kpi.product_id else None,
        "target": str(kpi.target) if kpi.target is not None else None, "value": str(current) if current is not None else None, "status": status(kpi, current),
        "history": [{"period": period.isoformat(), "value": str(value)} for period, value in sorted(history.items())],
    }


def product_health():
    rows = []
    for product in Product.objects.filter(state=PublishState.ACTIVE):
        resources = Resource.objects.filter(product=product, monitored=True).exclude(url="")
        uptimes = [result["month"] for result in (availability(resource) for resource in resources) if result["month"] is not None]
        source = ProductSource.objects.filter(product=product).first()
        activity = ActivityDaily.objects.filter(source=source).order_by("-date").first() if source else None
        repos = Repository.objects.filter(product=product, archived=False)
        rows.append(
            {
                "product": product.pk, "name": product.name,
                "uptime_month": round(sum(uptimes) / len(uptimes), 2) if uptimes else None,
                "resources_down": resources.filter(status=Resource.Status.DOWN).count(),
                "open_vulnerabilities": Vulnerability.objects.filter(product=product).exclude(status__in=Vulnerability.CLOSED).count(),
                "failing_ci": repos.filter(ci_status=Repository.CI.FAILURE).count(),
                "repositories": repos.count(),
                "open_incidents": Incident.objects.filter(product=product).exclude(status=Incident.Status.RESOLVED).count(),
                "active_users_30d": activity.active_users_30d if activity else None,
            }
        )
    return rows


def dashboard(month=None):
    month = finance.month_start(month or timezone.localdate())
    overview = finance.month_overview(month)
    profitability = finance.product_profitability(month)
    alerts = defaultdict(dict)
    for row in Alert.objects.filter(resolved_at=None).values("kind", "severity").annotate(total=Count("pk")):
        alerts[row["kind"]][row["severity"]] = row["total"]
    return {
        "month": month.isoformat(),
        "kpis": [kpi_row(kpi, month) for kpi in KPI.objects.filter(active=True).select_related("product")],
        "finance": {"income_cop": overview["income"]["cop"], "costs_cop": overview["costs"]["cop"], "net_cop": overview["net_cop"], "receivable_cop": overview["receivable"]["cop"], "overdue_cop": overview["overdue"]["cop"]},
        "profitability": [{"product": row["product"], "margin_cop": row["margin_cop"]} for row in profitability["products"]],
        "products": product_health(),
        "alerts": dict(alerts),
        "decisions": {
            "to_decide": Decision.objects.filter(status=Decision.Status.PROPOSED).count(),
            "to_review": Decision.objects.filter(status=Decision.Status.DECIDED, review_on__lte=timezone.localdate()).count(),
            "approvals": Approval.objects.filter(status=Approval.Status.PENDING).count(),
            "plans": Objective.objects.filter(status=Objective.Status.PROPOSED).count(),
        },
    }


def decide(decision, user, text):
    if decision.status != Decision.Status.PROPOSED:
        raise TaskStateError("Only a decision to make can be decided.")
    if not text.strip():
        raise TaskStateError("Write what was decided.")
    decision.decision, decision.status, decision.decided_by, decision.decided_at = text, Decision.Status.DECIDED, user, timezone.now()
    decision.save(update_fields=["decision", "status", "decided_by", "decided_at"])
    return decision


def reverse(decision, user, text):
    if decision.status != Decision.Status.DECIDED:
        raise TaskStateError("Only a decided decision can be reversed.")
    decision.status = Decision.Status.REVERSED
    decision.decision = f"{decision.decision}\n\nReversed: {text}".strip() if text.strip() else decision.decision
    decision.save(update_fields=["status", "decision"])
    return decision
