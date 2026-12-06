"""The KPI metric registry: each metric computes one month's value from the data Lúmina OS already holds, for the
whole company or one product. None means unknown (no data), never zero."""

from dataclasses import dataclass
from decimal import Decimal

from django.db.models import Sum

from finance import services as finance
from infra.models import Resource
from infra.operations import availability
from integrations.models import ActivityDaily, ProductSource
from marketing.models import ChannelMetric
from os_ui.models import Opportunity
from security.models import Vulnerability
from support import services as support
from support.models import Ticket
from work.models import Run, Task

ZERO = Decimal(0)


@dataclass(frozen=True)
class Metric:
    key: str
    label: str
    unit: str
    product_scoped: bool
    compute: object


def _subscription_rows(month, product):
    rows = finance.subscription_revenue(month)["products"]
    return [row for row in rows if product is None or row["product_id"] == product.pk]


def revenue(month, product):
    return Decimal(finance.month_overview(month)["income"]["cop"])


def costs(month, product):
    return Decimal(finance.month_overview(month)["costs"]["cop"])


def net(month, product):
    return Decimal(finance.month_overview(month)["net_cop"])


def mrr(month, product):
    rows = _subscription_rows(month, product)
    return sum((Decimal(row["mrr"]["cop"]) for row in rows), ZERO) if rows else None


def arr(month, product):
    value = mrr(month, product)
    return value * 12 if value is not None else None


def churn(month, product):
    rows = _subscription_rows(month, product)
    churned = sum(row["churned"] for row in rows)
    base = sum(row["active_subscriptions"] for row in rows) + churned
    return (Decimal(churned) * 100 / base).quantize(Decimal("0.01")) if base else None


def active_users(month, product):
    sources = ProductSource.objects.all() if product is None else ProductSource.objects.filter(product=product)
    end = finance.month_end(month)
    values = []
    for source in sources:
        latest = ActivityDaily.objects.filter(source=source, date__lte=end, date__gte=month).order_by("-date").first()
        if latest is not None:
            values.append(latest.active_users_30d)
    return Decimal(sum(values)) if values else None


def pipeline(month, product):
    queryset = Opportunity.objects.exclude(stage__in=[Opportunity.Stage.WON, Opportunity.Stage.LOST]).exclude(amount=None)
    if product is not None:
        queryset = queryset.filter(product=product)
    totals = finance.Totals()
    for item in queryset:
        totals.add(item.amount, item.currency, finance.month_end(month))
    return totals.cop.quantize(Decimal("0.01"))


def win_rate(month, product):
    queryset = Opportunity.objects.filter(stage__in=[Opportunity.Stage.WON, Opportunity.Stage.LOST], updated_at__date__range=(month, finance.month_end(month)))
    if product is not None:
        queryset = queryset.filter(product=product)
    closed = queryset.count()
    won = queryset.filter(stage=Opportunity.Stage.WON).count()
    return (Decimal(won) * 100 / closed).quantize(Decimal("0.01")) if closed else None


def open_vulnerabilities(month, product):
    queryset = Vulnerability.objects.exclude(status__in=Vulnerability.CLOSED)
    return Decimal((queryset if product is None else queryset.filter(product=product)).count())


def uptime(month, product):
    resources = Resource.objects.filter(monitored=True).exclude(url="")
    if product is not None:
        resources = resources.filter(product=product)
    values = [result["month"] for result in (availability(resource) for resource in resources) if result["month"] is not None]
    return (Decimal(str(sum(values))) / len(values)).quantize(Decimal("0.01")) if values else None


def tasks_completed(month, product):
    queryset = Task.objects.filter(status=Task.Status.DONE, completed_at__date__range=(month, finance.month_end(month)))
    return Decimal((queryset if product is None else queryset.filter(product=product)).count())


def ai_cost(month, product):
    queryset = Run.objects.filter(started_at__date__range=(month, finance.month_end(month)))
    if product is not None:
        queryset = queryset.filter(task__product=product)
    return (queryset.aggregate(total=Sum("cost_usd"))["total"] or ZERO).quantize(Decimal("0.0001"))


def _month_range(month):
    return month, finance.month_end(month)


def csat(month, product):
    start, end = _month_range(month)
    value = support.satisfaction(start, end, product)["csat_satisfied_share"]
    return (Decimal(str(value)) * 100).quantize(Decimal("0.01")) if value is not None else None


def nps(month, product):
    start, end = _month_range(month)
    value = support.satisfaction(start, end, product)["nps"]
    return Decimal(str(value)) if value is not None else None


def tickets_opened(month, product):
    start, end = _month_range(month)
    tickets = Ticket.objects.filter(created_at__date__gte=start, created_at__date__lte=end)
    return tickets.filter(product=product).count() if product is not None else tickets.count()


def marketing_leads(month, product):
    start, end = _month_range(month)
    rows = ChannelMetric.objects.filter(date__gte=start, date__lte=end)
    if product is not None:
        rows = rows.filter(product=product)
    return rows.aggregate(total=Sum("leads"))["total"] if rows.exists() else None


REGISTRY = {
    metric.key: metric
    for metric in [
        Metric("revenue_cop", "Income of the month, in COP", "cop", False, revenue),
        Metric("costs_cop", "Costs of the month, in COP", "cop", False, costs),
        Metric("net_cop", "Net result of the month, in COP", "cop", False, net),
        Metric("mrr_cop", "Monthly recurring revenue, in COP", "cop", True, mrr),
        Metric("arr_cop", "Annual recurring revenue, in COP", "cop", True, arr),
        Metric("churn_rate", "Subscription churn of the month, percent", "percent", True, churn),
        Metric("active_users_30d", "Users active in 30 days", "count", True, active_users),
        Metric("pipeline_cop", "Open pipeline, in COP", "cop", True, pipeline),
        Metric("win_rate", "Opportunities won of those closed this month, percent", "percent", True, win_rate),
        Metric("open_vulnerabilities", "Open vulnerabilities", "count", True, open_vulnerabilities),
        Metric("uptime_month", "Average 30-day uptime, percent", "percent", True, uptime),
        Metric("tasks_completed", "Tasks completed in the month", "count", True, tasks_completed),
        Metric("ai_cost_usd", "AI cost of the month, in USD", "usd", True, ai_cost),
        Metric("csat", "Satisfied customers (CSAT 4 or 5), percent", "percent", True, csat),
        Metric("nps", "Net promoter score", "count", True, nps),
        Metric("tickets_opened", "Support tickets opened in the month", "count", True, tickets_opened),
        Metric("marketing_leads", "Leads from marketing channels", "count", True, marketing_leads),
    ]
}


def compute(key, month, product=None):
    metric = REGISTRY[key]
    if product is not None and not metric.product_scoped:
        return None
    return metric.compute(finance.month_start(month), product)

