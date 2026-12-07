"""Queue actions of the commercial cycle. The commercial agent (autonomy 1 to 2) only drafts: a proposal it
writes waits for the owner's approval like any other, and a follow-up is a task for the salesperson to send."""

from django.utils import timezone
from pydantic import BaseModel, ConfigDict

from orchestration import claude, knowledge
from os_ui.models import Opportunity
from work import engine
from work.actions import ActionError, Param, register
from work.models import Department, Task

from commercial import services
from commercial.models import ProposalTemplate


class ProposalDraft(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str
    body: str


class FollowUpDraft(BaseModel):
    model_config = ConfigDict(extra="forbid")

    subject: str
    message: str
    suggested_next_step: str


def _facts(opportunity):
    lines = [
        f"Company: {opportunity.client.name if opportunity.client else opportunity.party_name}",
        f"Interested in: {opportunity.interest}",
        f"Stage: {opportunity.get_stage_display()}",
        f"Kind: {opportunity.get_kind_display()}",
        f"Next action recorded: {opportunity.next_action}",
    ]
    if opportunity.amount is not None:
        lines.append(f"Expected value: {opportunity.amount} {opportunity.currency}")
    contacts = opportunity.client.contacts.all()[:5] if opportunity.client else []
    lines.extend(f"Contact: {contact.name}, {contact.role}" for contact in contacts)
    return "\n".join(lines)


@register(
    "agents.draft_proposal",
    label="Draft a proposal (commercial agent)",
    description="The commercial agent writes a proposal draft for an opportunity; the owner approves it before anyone sends it.",
    params={"opportunity": Param("int", "Opportunity id"), "template": Param("int", "Proposal template id", required=False)},
)
def draft_proposal(task, params):
    opportunity = Opportunity.objects.select_related("client", "product", "service", "owner").filter(pk=params["opportunity"]).first()
    if opportunity is None:
        raise ActionError("The opportunity no longer exists.")
    template = ProposalTemplate.objects.filter(pk=params.get("template"), active=True).first() if params.get("template") else None
    base = services.render_template(template, opportunity, opportunity.amount, opportunity.currency) if template else ""
    prompt = (
        f"{_facts(opportunity)}\n\n"
        "Write a proposal for this client in the language they would expect (Spanish for Colombian companies). "
        "State the problem, the proposed scope, deliverables, timeline, the investment and what is out of scope. "
        "Never invent prices, dates or commitments that are not in the facts; leave a clear placeholder instead."
        + (f"\n\nStart from this template and keep its structure:\n{base}" if base else "")
    )
    try:
        draft, run = claude.ask(
            claude.worker_agent("commercial"), prompt, ProposalDraft, title=f"Proposal draft: {opportunity.party_name}",
            context=knowledge.context_for(opportunity.product, query=str(opportunity.interest)), task=task, action="agents.draft_proposal",
        )
    except claude.AgentRunError as exc:
        raise ActionError(str(exc)) from exc
    proposal = services.create_proposal(
        opportunity, task.created_by, title=draft.title[:200], body=draft.body, amount=opportunity.amount,
        currency=opportunity.currency, template=template, drafted_by_agent=True,
    )
    return {"proposal": proposal.pk, "run": run.pk}


@register(
    "agents.commercial_followups",
    label="Draft follow-ups (commercial agent)",
    description="For every open opportunity whose follow-up is due, the commercial agent drafts a message as a task for its salesperson. Nothing is sent.",
)
def commercial_followups(task, params):
    today = timezone.localdate()
    agent = claude.worker_agent("commercial")
    drafted = []
    due = Opportunity.objects.filter(follow_up_date__lte=today).exclude(stage__in=[Opportunity.Stage.WON, Opportunity.Stage.LOST]).select_related("client", "product", "service", "owner")
    for opportunity in due[:25]:
        ref = f"followup:{opportunity.pk}:{opportunity.follow_up_date.isoformat()}"
        if Task.objects.filter(external_ref=ref).exists():
            continue
        try:
            draft, _ = claude.ask(
                agent, f"{_facts(opportunity)}\n\nDraft a short, specific follow-up message for the contact. Do not promise anything new.",
                FollowUpDraft, title=f"Follow-up: {opportunity.party_name}", task=task, action="agents.commercial_followups",
            )
        except claude.AgentRunError as exc:
            if drafted:
                break  # keep what was drafted; the next run continues
            raise ActionError(str(exc)) from exc
        follow_up = engine.spawn(
            title=f"Send follow-up: {opportunity.party_name}",
            description=f"Subject: {draft.subject}\n\n{draft.message}\n\nNext step: {draft.suggested_next_step}\n\nDrafted by the commercial agent; review it and send it yourself.",
            department=Department.COMMERCIAL,
            product=opportunity.product,
            assignee=opportunity.owner or services.owner_user(),
            due_date=today,
            external_ref=ref,
            created_by=task.created_by,
        )
        drafted.append(follow_up.pk)
    return {"drafted": drafted}


@register(
    "commercial.renewal_reminders",
    label="Contract renewal reminders",
    description="Opens a task and a contract.renewal_due event for every active contract inside its notice window.",
)
def renewal_reminders(task, params):
    return {"tasks": [created.pk for created in services.renewal_reminders()]}
