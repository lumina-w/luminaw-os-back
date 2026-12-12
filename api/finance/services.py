"""Finance figures. Money is kept in its own currency and converted to COP only for totals, with the rate of
the day (the TRM for USD). A missing rate leaves that amount out of the COP total and says so."""

from calendar import monthrange
from collections import defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal

import httpx
from django.conf import settings
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from commercial.models import Contract
from infra.models import Subscription
from integrations.models import CommercialEvent, ExternalAccount, ProductCatalog, ProductSource
from os_ui.models import Product
from projects.models import ClientProject
from projects.services import project_figures
from work.engine import TaskStateError
from work.models import Run

from finance.models import ExchangeRate, Expense, Invoice

CENT = Decimal("0.01")
ACTIVE_SUBSCRIPTIONS = ("active", "past_due")
CHURNED = ("subscription.canceled", "subscription.expired")


def month_start(day):
    return day.replace(day=1)


def month_end(day):
    return day.replace(day=monthrange(day.year, day.month)[1])


def shift_month(day, months):
    index = day.year * 12 + day.month - 1 + months
    return date(index // 12, index % 12 + 1, 1)


# Exchange rates


def rate(currency, on_date):
    """Pesos per unit of the currency on the date (the latest rate at or before it), or None."""
    currency = currency.upper()
    if currency == "COP":
        return Decimal(1)
    row = ExchangeRate.objects.filter(currency=currency, date__lte=on_date).order_by("-date").first()
    return row.cop_per_unit if row else None


class Totals:
    """Sums per currency plus the COP total of what could be converted."""

    def __init__(self):
        self.by_currency, self.cop, self.unconverted = defaultdict(Decimal), Decimal(0), set()

    def add(self, amount, currency, on_date):
        if amount is None or not currency:
            return
        self.by_currency[currency.upper()] += Decimal(amount)
        factor = rate(currency, on_date)
        if factor is None:
            self.unconverted.add(currency.upper())
        else:
            self.cop += Decimal(amount) * factor

    def data(self):
        return {
            "cop": str(self.cop.quantize(CENT)),
            "by_currency": {code: str(total.quantize(CENT)) for code, total in sorted(self.by_currency.items())},
            "unconverted": sorted(self.unconverted),
        }


def fetch_trm(client=None, days=10):
    """Store the official TRM (pesos per US dollar) of the last days, one row per calendar day it applies to."""
    if not settings.TRM_SOURCE_URL:
        return 0
    own = client is None
    client = client or httpx.Client(timeout=httpx.Timeout(15.0, connect=5.0), follow_redirects=False)
    try:
        response = client.get(settings.TRM_SOURCE_URL, params={"$order": "vigenciadesde DESC", "$limit": str(days)})
        response.raise_for_status()
        rows = response.json()
    finally:
        if own:
            client.close()
    stored = 0
    today = timezone.localdate()
    for row in rows if isinstance(rows, list) else []:
        try:
            value = Decimal(str(row["valor"]))
            start = datetime.fromisoformat(str(row["vigenciadesde"])[:10]).date()
            end = min(datetime.fromisoformat(str(row.get("vigenciahasta") or row["vigenciadesde"])[:10]).date(), today)
        except (KeyError, ValueError, ArithmeticError):
            continue
        if value <= 0 or row.get("unidad", "COP") != "COP":
            continue
        day = start
        while day <= end:
            ExchangeRate.objects.update_or_create(date=day, currency="USD", defaults={"cop_per_unit": value, "source": "trm"})
            stored += 1
            day += timedelta(days=1)
    return stored


# Expenses: paying is a money movement and needs the owner's approval first.


def approve_expense(expense, user):
    if expense.status != Expense.Status.REQUESTED:
        raise TaskStateError("Only an expense waiting for approval can be approved or rejected.")
    expense.status, expense.approved_by, expense.approved_at = Expense.Status.APPROVED, user, timezone.now()
    expense.save(update_fields=["status", "approved_by", "approved_at"])


def reject_expense(expense, user):
    if expense.status != Expense.Status.REQUESTED:
        raise TaskStateError("Only an expense waiting for approval can be approved or rejected.")
    expense.status, expense.approved_by, expense.approved_at = Expense.Status.REJECTED, user, timezone.now()
    expense.save(update_fields=["status", "approved_by", "approved_at"])


def pay_expense(expense, paid_on):
    if expense.status != Expense.Status.APPROVED:
        raise TaskStateError("An expense is paid only after the owner approves it.")
    expense.status, expense.paid_on = Expense.Status.PAID, paid_on
    expense.save(update_fields=["status", "paid_on"])


@transaction.atomic
def issue_invoice(invoice):
    if invoice.status != Invoice.Status.DRAFT:
        raise TaskStateError("Only a draft invoice can be issued.")
    invoice.status = Invoice.Status.ISSUED
    invoice.save(update_fields=["status"])


def mark_invoice_paid(invoice, paid_on):
    if invoice.status != Invoice.Status.ISSUED:
        raise TaskStateError("Only an issued invoice can be marked paid.")
    invoice.status, invoice.paid_on = Invoice.Status.PAID, paid_on
    invoice.save(update_fields=["status", "paid_on"])


def void_invoice(invoice):
    if invoice.status == Invoice.Status.PAID:
        raise TaskStateError("A paid invoice cannot be voided; record a credit instead.")
    invoice.status = Invoice.Status.VOID
    invoice.save(update_fields=["status"])


# Subscription revenue from the commercial integration (parallel track).


def _monthly_price(plan, preferred="COP"):
    prices = [price for price in plan.get("prices") or [] if price.get("interval") in ("month", "year") and price.get("amount") not in (None, "")]
    if not prices:
        return None, ""
    price = next((item for item in prices if item.get("currency") == preferred), prices[0])
    amount = Decimal(str(price["amount"]))
    return (amount / 12 if price["interval"] == "year" else amount), price.get("currency", "")


def _payments(source, start, end):
    """Collected money of the period from payment events: succeeded minus refunded, per currency."""
    totals = Totals()
    events = CommercialEvent.objects.filter(source=source, type__in=("payment.succeeded", "payment.refunded"), occurred_at__date__range=(start, end))
    seen = {}
    for event in events.order_by("sequence"):
        seen[event.subject_id or str(event.event_id)] = event
    for event in seen.values():
        data = event.data or {}
        amount = Decimal(int(data.get("amount_minor") or 0) - int(data.get("refunded_amount_minor") or 0)) / 100
        totals.add(amount, data.get("currency", ""), event.occurred_at.date())
    return totals


def subscription_revenue(month=None):
    """Per product with a source: estimated MRR and ARR from plan list prices, collected revenue and churn of the month."""
    today = timezone.localdate()
    month = month_start(month or today)
    end = min(month_end(month), today)
    rows = []
    for source in ProductSource.objects.select_related("product"):
        catalog = ProductCatalog.objects.filter(source=source).first()
        plans = {plan.get("code"): plan for plan in (catalog.plans if catalog else [])}
        accounts = ExternalAccount.objects.filter(source=source, erased=False, current_subscription_status__in=ACTIVE_SUBSCRIPTIONS)
        mrr, unpriced = Totals(), 0
        for account in accounts.only("current_plan_code"):
            amount, currency = _monthly_price(plans.get(account.current_plan_code) or {})
            if amount is None:
                unpriced += 1
            else:
                mrr.add(amount, currency, end)
        active = accounts.count()
        churned = CommercialEvent.objects.filter(source=source, type__in=CHURNED, occurred_at__date__range=(month, end)).values("account_id").distinct().count()
        base = active + churned
        rows.append(
            {
                "product": source.product.name if source.product_id else source.slug,
                "product_id": source.product_id,
                "active_subscriptions": active,
                "unpriced_subscriptions": unpriced,
                "mrr": mrr.data(),
                "arr_cop": str((mrr.cop * 12).quantize(CENT)),
                "collected": _payments(source, month, end).data(),
                "churned": churned,
                "churn_rate": round(churned / base, 4) if base else None,
            }
        )
    return {"month": month.isoformat(), "products": rows}


# The month: income, costs, cash flow.


def _operating_costs(month, end):
    """Phase 1 operating costs: active provider subscriptions (monthly equivalent) and AI runs of the month."""
    totals = Totals()
    for subscription in Subscription.objects.filter(active=True).exclude(period=Subscription.Period.USAGE):
        totals.add(subscription.monthly_amount, subscription.currency, end)
    ai = Run.objects.filter(started_at__date__range=(month, end)).exclude(cost_usd=None).aggregate(total=Sum("cost_usd"))["total"]
    totals.add(ai or Decimal(0), "USD", end)
    return totals


def month_overview(month=None):
    today = timezone.localdate()
    month = month_start(month or today)
    end = min(month_end(month), today) if month <= today else month_end(month)
    invoices, expenses = Totals(), Totals()
    for invoice in Invoice.objects.filter(status=Invoice.Status.PAID, paid_on__range=(month, end)):
        invoices.add(invoice.amount, invoice.currency, invoice.paid_on)
    for expense in Expense.objects.filter(status=Expense.Status.PAID, paid_on__range=(month, end)):
        expenses.add(expense.amount, expense.currency, expense.paid_on)
    subscriptions = Totals()
    for row in subscription_revenue(month)["products"]:
        for currency, amount in row["collected"]["by_currency"].items():
            subscriptions.add(Decimal(amount), currency, end)
    operating = _operating_costs(month, end)
    income = invoices.cop + subscriptions.cop
    costs = expenses.cop + operating.cop
    outstanding, overdue = Totals(), Totals()
    for invoice in Invoice.objects.filter(status=Invoice.Status.ISSUED):
        outstanding.add(invoice.amount, invoice.currency, today)
        if invoice.due_date < today:
            overdue.add(invoice.amount, invoice.currency, today)
    return {
        "month": month.isoformat(),
        "income": {"invoices": invoices.data(), "subscriptions": subscriptions.data(), "cop": str(income.quantize(CENT))},
        "costs": {"expenses": expenses.data(), "operating": operating.data(), "cop": str(costs.quantize(CENT))},
        "net_cop": str((income - costs).quantize(CENT)),
        "receivable": outstanding.data(),
        "overdue": overdue.data(),
        "expenses_waiting_approval": Expense.objects.filter(status=Expense.Status.REQUESTED).count(),
        "usd_rate": str(rate("USD", end)) if rate("USD", end) is not None else None,
    }


def cash_flow(months=6):
    today = timezone.localdate()
    series = []
    for offset in range(months - 1, -1, -1):
        month = shift_month(month_start(today), -offset)
        overview = month_overview(month)
        series.append({"month": overview["month"], "in_cop": overview["income"]["cop"], "out_cop": overview["costs"]["cop"], "net_cop": overview["net_cop"]})
    return series


# Profitability.


def _cop(totals):
    return Decimal(totals.data()["cop"])


def product_profitability(month=None):
    """Per product, this month: subscription collections plus paid invoices, minus tagged expenses, provider
    subscriptions and AI runs on its tasks."""
    today = timezone.localdate()
    month = month_start(month or today)
    end = min(month_end(month), today)
    revenue_rows = {row["product_id"]: row for row in subscription_revenue(month)["products"] if row["product_id"]}
    rows = []
    for product in Product.objects.order_by("name"):
        revenue, cost = Totals(), Totals()
        if product.pk in revenue_rows:
            for currency, amount in revenue_rows[product.pk]["collected"]["by_currency"].items():
                revenue.add(Decimal(amount), currency, end)
        for invoice in Invoice.objects.filter(product=product, status=Invoice.Status.PAID, paid_on__range=(month, end)):
            revenue.add(invoice.amount, invoice.currency, invoice.paid_on)
        for expense in Expense.objects.filter(product=product, status=Expense.Status.PAID, paid_on__range=(month, end)):
            cost.add(expense.amount, expense.currency, expense.paid_on)
        for subscription in Subscription.objects.filter(product=product, active=True).exclude(period=Subscription.Period.USAGE):
            cost.add(subscription.monthly_amount, subscription.currency, end)
        ai = Run.objects.filter(task__product=product, started_at__date__range=(month, end)).aggregate(total=Sum("cost_usd"))["total"]
        cost.add(ai or Decimal(0), "USD", end)
        if not revenue.by_currency and not any(cost.by_currency.values()):
            continue
        margin = _cop(revenue) - _cop(cost)
        rows.append({"product": product.name, "product_id": product.pk, "revenue": revenue.data(), "cost": cost.data(), "margin_cop": str(margin.quantize(CENT))})
    return {"month": month.isoformat(), "products": rows}


def project_profitability():
    """Per client project, over its life: budget, invoiced and collected, against the cost of hours, expenses and AI."""
    today = timezone.localdate()
    rows = []
    for project in ClientProject.objects.select_related("client").exclude(status=ClientProject.Status.CANCELLED):
        figures = project_figures(project)
        invoiced, collected, cost = Totals(), Totals(), Totals()
        for invoice in project.invoices.exclude(status__in=[Invoice.Status.DRAFT, Invoice.Status.VOID]):
            invoiced.add(invoice.amount, invoice.currency, invoice.issue_date)
            if invoice.status == Invoice.Status.PAID:
                collected.add(invoice.amount, invoice.currency, invoice.paid_on)
        if figures["hours_cost"] is not None and project.currency:
            cost.add(Decimal(figures["hours_cost"]), project.currency, today)
        for expense in project.expenses.filter(status=Expense.Status.PAID):
            cost.add(expense.amount, expense.currency, expense.paid_on)
        cost.add(Decimal(figures["ai_cost_usd"]), "USD", today)
        budget = Totals()
        if project.budget is not None and project.currency:
            budget.add(project.budget, project.currency, today)
        rows.append(
            {
                "project": project.name,
                "project_id": project.pk,
                "client": project.client.name,
                "status": project.status,
                "budget": budget.data(),
                "invoiced": invoiced.data(),
                "collected": collected.data(),
                "cost": cost.data(),
                "margin_cop": str((_cop(collected) - _cop(cost)).quantize(CENT)),
                "hours": {"estimated": figures["estimated_hours"], "actual": figures["actual_hours"]},
                "ai_cost_usd": figures["ai_cost_usd"],
            }
        )
    return rows


# Anomalies and reminders for the finance agent.


def anomalies(month=None):
    today = timezone.localdate()
    month = month_start(month or today)
    end = min(month_end(month), today)
    found = []
    for invoice in Invoice.objects.filter(status=Invoice.Status.ISSUED, due_date__lt=today).select_related("client"):
        found.append(f"Invoice {invoice.number} to {invoice.client.name} is {(today - invoice.due_date).days} days overdue ({invoice.amount} {invoice.currency}).")
    for category in Expense.Category.values:
        current = Totals()
        for expense in Expense.objects.filter(category=category, status=Expense.Status.PAID, paid_on__range=(month, end)):
            current.add(expense.amount, expense.currency, expense.paid_on)
        previous = Totals()
        for expense in Expense.objects.filter(category=category, status=Expense.Status.PAID, paid_on__range=(shift_month(month, -3), month - timedelta(days=1))):
            previous.add(expense.amount, expense.currency, expense.paid_on)
        average = previous.cop / 3
        if average > 0 and current.cop > 2 * average:
            found.append(f"{Expense.Category(category).label} spending this month ({current.cop.quantize(CENT)} COP) is more than twice the 3-month average ({average.quantize(CENT)} COP).")
    for contract in Contract.objects.filter(status=Contract.Status.ACTIVE, renewal_date__range=(today, today + timedelta(days=30))).select_related("client"):
        found.append(f"Contract {contract.title} with {contract.client.name} renews on {contract.renewal_date.isoformat()}.")
    for subscription in Subscription.objects.filter(active=True, renewal_date__range=(today, today + timedelta(days=30))):
        found.append(f"Provider subscription {subscription.provider} {subscription.service} renews on {subscription.renewal_date.isoformat()} ({subscription.amount} {subscription.currency}).")
    if rate("USD", today) is None:
        found.append("There is no USD exchange rate; dollar amounts are left out of the COP totals.")
    return found
