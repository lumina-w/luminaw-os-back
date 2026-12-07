"""The customer success agent (autonomy 1 to 2): ticket triage with a suggested answer, churn risk analysis
and the analysis of a cancellation. It never answers a customer by itself: a person sends what it suggests.
A recoverable cancellation gets a recovery proposal from the commercial agent, approved by the owner."""

from typing import Literal

from django.utils import timezone
from pydantic import BaseModel, ConfigDict

from commercial.actions import draft_proposal
from integrations.models import CommercialEvent
from orchestration import claude, knowledge
from work.actions import ActionError, Param, register

from support import services
from support.models import Cancellation, ChurnRisk, Ticket


class Triage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: Literal["question", "bug", "incident", "billing", "account", "feature", "cancellation", "other"]
    priority: Literal["low", "medium", "high", "critical"]
    summary: str
    suggested_reply: str


class RiskAnalysis(BaseModel):
    model_config = ConfigDict(extra="forbid")

    analysis: str
    actions: list[str]


class CancellationAnalysis(BaseModel):
    model_config = ConfigDict(extra="forbid")

    likely_reason: str
    analysis: str
    recoverable: bool
    recovery_offer: str


def _agent():
    return claude.worker_agent("customer_success")


@register(
    "agents.triage_ticket",
    label="Triage a support ticket (customer success agent)",
    description="The customer success agent classifies a ticket, sets its priority and suggests an answer that a person reviews and sends.",
    params={"ticket": Param("int", "Ticket id")},
)
def triage_ticket(task, params):
    ticket = Ticket.objects.select_related("product", "client").filter(pk=params["ticket"]).first()
    if ticket is None:
        raise ActionError("The ticket no longer exists.")
    history = "\n".join(f"{'Customer' if m.from_customer else 'Team'}: {m.body}" for m in ticket.messages.filter(internal=False)[:20])
    prompt = (
        f"Product: {ticket.product.name if ticket.product_id else 'not set'}\nChannel: {ticket.get_channel_display()}\n"
        f"Subject: {ticket.subject}\n\nConversation:\n{history or ticket.body}\n\n"
        "Classify the ticket: a bug is wrong behavior of the product, an incident is the service down or degraded for many. "
        "Priority: critical when the service is down or data is at risk, high when the customer cannot work, medium for a broken workflow with a way around, low for questions and requests. "
        "Summarize it in two sentences for the team. Suggest a reply to the customer in their language (Spanish unless they wrote in English), "
        "kind and precise, using only the knowledge provided; when the knowledge does not answer, say the team will confirm and never invent steps, dates or compensation. Never use em-dashes."
    )
    try:
        answer, run = claude.ask(_agent(), prompt, Triage, title=f"Triage: {ticket.subject}"[:200], context=knowledge.context_for(ticket.product, query=ticket.subject), task=task, action="agents.triage_ticket")
    except claude.AgentRunError as exc:
        raise ActionError(str(exc)) from exc
    ticket.category, ticket.triage_summary, ticket.suggested_reply, ticket.triaged_by_agent = answer.category, answer.summary, answer.suggested_reply, True
    ticket.save(update_fields=["category", "triage_summary", "suggested_reply", "triaged_by_agent", "updated_at"])
    if answer.priority != ticket.priority:
        services.reprioritize(ticket, answer.priority)
    return {"ticket": ticket.pk, "run": run.pk}


@register(
    "agents.churn_analysis",
    label="Explain a churn risk (customer success agent)",
    description="The customer success agent explains why a customer may leave and what to do about it.",
    params={"risk": Param("int", "Churn risk id")},
)
def churn_analysis(task, params):
    risk = ChurnRisk.objects.select_related("product", "client", "account").filter(pk=params["risk"]).first()
    if risk is None:
        raise ActionError("The churn risk no longer exists.")
    tickets = Ticket.objects.filter(account=risk.account) if risk.account_id else Ticket.objects.filter(client=risk.client)
    recent = "\n".join(f"- {t.created_at:%Y-%m-%d} {t.get_category_display()} ({t.get_priority_display()}, {t.get_status_display()}): {t.subject}" for t in tickets[:15])
    signals = "\n".join(f"- {item['key']} (+{item['points']}) {item.get('detail', '')}" for item in risk.signals)
    prompt = (
        f"Customer: {risk.customer}\nProduct: {risk.product.name if risk.product_id else 'not set'}\nRisk score: {risk.score} of 100 ({risk.get_level_display()})\n"
        f"Signals:\n{signals}\n\nRecent tickets:\n{recent or 'none'}\n\n"
        "Explain in Spanish, in at most five sentences, why this customer may leave, based only on these signals and tickets. "
        "Then list at most four concrete actions for the team, most effective first. Never invent facts. Never use em-dashes."
    )
    try:
        answer, run = claude.ask(_agent(), prompt, RiskAnalysis, title=f"Churn risk: {risk.customer}"[:200], context=knowledge.context_for(risk.product, query="retention"), task=task, action="agents.churn_analysis")
    except claude.AgentRunError as exc:
        raise ActionError(str(exc)) from exc
    risk.analysis, risk.actions, risk.analyzed_at = answer.analysis, answer.actions[:4], timezone.now()
    risk.save(update_fields=["analysis", "actions", "analyzed_at"])
    return {"risk": risk.pk, "run": run.pk}


@register(
    "agents.cancellation_analysis",
    label="Analyze a cancellation (customer success and commercial agents)",
    description="The customer success agent analyzes why a customer canceled; when it is recoverable the commercial agent drafts a recovery proposal for the owner to approve.",
    params={"cancellation": Param("int", "Cancellation id")},
)
def cancellation_analysis(task, params):
    cancellation = Cancellation.objects.select_related("product", "client", "account__source").filter(pk=params["cancellation"]).first()
    if cancellation is None:
        raise ActionError("The cancellation no longer exists.")
    if cancellation.status in Cancellation.CLOSED:
        raise ActionError("This cancellation is already closed.")
    account = cancellation.account
    lines = [f"Customer: {cancellation.customer}", f"Product: {cancellation.product.name if cancellation.product_id else 'not set'}", f"Reported: {cancellation.reported_at:%Y-%m-%d}", f"Ends at period end: {'yes' if cancellation.scheduled else 'no'}"]
    if cancellation.reason:
        lines.append(f"Reason given: {cancellation.reason}")
    if account is not None:
        lines.append(f"Plan: {account.current_plan_code or 'unknown'}; members: {account.members_count}; customer since {account.source_created_at:%Y-%m-%d}")
        history = CommercialEvent.objects.filter(source=account.source, account_id=account.external_id).order_by("-sequence")[:15]
        lines.extend(f"Event {event.occurred_at:%Y-%m-%d}: {event.type}" for event in history)
    tickets = Ticket.objects.filter(account=account) if account is not None else Ticket.objects.filter(client=cancellation.client) if cancellation.client_id else Ticket.objects.none()
    lines.extend(f"Ticket {t.created_at:%Y-%m-%d} {t.get_category_display()}: {t.subject} ({t.get_status_display()})" for t in tickets[:10])
    prompt = (
        "\n".join(lines)
        + "\n\nAnalyze this cancellation in Spanish: the likely reason, based only on the facts above (say so when they are not enough), "
        "whether the customer is recoverable, and the recovery offer you would make (what to change, fix or offer; never invent discounts or prices, describe the kind of offer). Never use em-dashes."
    )
    try:
        answer, run = claude.ask(_agent(), prompt, CancellationAnalysis, title=f"Cancellation: {cancellation.customer}"[:200], context=knowledge.context_for(cancellation.product, query="cancellation"), task=task, action="agents.cancellation_analysis")
    except claude.AgentRunError as exc:
        raise ActionError(str(exc)) from exc
    cancellation.analysis = f"{answer.likely_reason}\n\n{answer.analysis}".strip()
    cancellation.recoverable, cancellation.recovery_offer = answer.recoverable, answer.recovery_offer
    cancellation.status = Cancellation.Status.ANALYZED
    cancellation.save(update_fields=["analysis", "recoverable", "recovery_offer", "status"])
    result = {"cancellation": cancellation.pk, "run": run.pk}
    if answer.recoverable and cancellation.product_id:
        opportunity = services.start_recovery(cancellation, task.created_by)
        opportunity.next_action = f"Recovery offer: {answer.recovery_offer}"[:2000]
        opportunity.save(update_fields=["next_action", "updated_at"])
        try:
            drafted = draft_proposal(task, {"opportunity": opportunity.pk})
        except ActionError as exc:
            # The analysis stands; the salesperson can ask for the proposal again from the opportunity.
            result["proposal_error"] = str(exc)
        else:
            cancellation.proposal_id = drafted["proposal"]
            cancellation.save(update_fields=["proposal"])
            result["proposal"] = drafted["proposal"]
    return result
