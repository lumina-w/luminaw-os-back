"""The finance agent (autonomy 0 to 1): it reads the month and writes the report. It never moves money."""

from pydantic import BaseModel, ConfigDict

from django.utils import timezone

from orchestration import claude
from work.actions import ActionError, register

from finance import services
from finance.models import FinanceReport


class FinanceText(BaseModel):
    model_config = ConfigDict(extra="forbid")

    body: str


def report_facts(month):
    return {
        "overview": services.month_overview(month),
        "subscriptions": services.subscription_revenue(month),
        "products": services.product_profitability(month),
        "projects": services.project_profitability(),
    }


def plain_report(month, facts, found):
    overview = facts["overview"]
    lines = [
        f"Finance report {month:%Y-%m}",
        f"Income: {overview['income']['cop']} COP (invoices {overview['income']['invoices']['cop']}, subscriptions {overview['income']['subscriptions']['cop']}).",
        f"Costs: {overview['costs']['cop']} COP (expenses {overview['costs']['expenses']['cop']}, operating {overview['costs']['operating']['cop']}).",
        f"Net: {overview['net_cop']} COP. Receivable: {overview['receivable']['cop']} COP, overdue {overview['overdue']['cop']} COP.",
    ]
    for row in facts["subscriptions"]["products"]:
        lines.append(f"{row['product']}: MRR {row['mrr']['cop']} COP, ARR {row['arr_cop']} COP, {row['active_subscriptions']} active, churn {row['churn_rate'] if row['churn_rate'] is not None else 'n/a'}.")
    if found:
        lines.append("Attention:")
        lines.extend(f"- {item}" for item in found)
    return "\n".join(lines)


def compose(month=None, client=None):
    month = services.month_start(month or timezone.localdate())
    facts, found = report_facts(month), services.anomalies(month)
    body, run, by_agent = plain_report(month, facts, found), None, False
    agent = claude.worker_agent("finance")
    if agent is not None:
        prompt = (
            f"Facts of {month:%Y-%m} (amounts in COP unless a currency is given):\n{facts}\n\nAnomalies and reminders:\n{found}\n\n"
            "Write the monthly finance report for the owner, in Spanish: income, costs, net result, subscription revenue "
            "(MRR, ARR, churn), profitability per product and project, and what needs attention. Use only these facts. "
            "Never suggest moving money without the owner's approval."
        )
        try:
            answer, run = claude.ask(agent, prompt, FinanceText, title=f"Finance report {month:%Y-%m}", client=client, action="agents.finance_report")
            body, by_agent = answer.body, True
        except claude.AgentRunError:
            pass  # the facts alone are still a correct report
    report, _ = FinanceReport.objects.update_or_create(
        month=month, defaults={"facts": facts, "body": body, "anomalies": found, "written_by_agent": by_agent, "run": run}
    )
    return report


@register(
    "finance.fetch_trm",
    label="Fetch the TRM",
    description="Stores the official peso per dollar rate (TRM) of the last days.",
)
def fetch_trm(task, params):
    try:
        return {"days": services.fetch_trm()}
    except Exception as exc:  # noqa: BLE001  the source is external; the attempt is retried
        raise ActionError("The TRM source could not be read.") from exc


@register(
    "agents.finance_report",
    label="Monthly finance report (finance agent)",
    description="Income, costs, subscription revenue, profitability and anomalies of the current month.",
)
def finance_report(task, params):
    report = compose()
    return {"report": report.pk, "written_by_agent": report.written_by_agent}
