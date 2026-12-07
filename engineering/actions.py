"""The architecture agent (autonomy 1): it drafts implementation proposals and ADRs. The owner decides."""

from pydantic import BaseModel, ConfigDict

from orchestration import claude, knowledge
from work.actions import ActionError, Param, register

from engineering import services
from engineering.models import ArchitectureProposal


class ProposalText(BaseModel):
    model_config = ConfigDict(extra="forbid")

    context: str
    proposal: str
    decision: str
    alternatives: list[str]
    consequences: str


@register(
    "agents.architecture_proposal",
    label="Implementation proposal and ADR (architecture agent)",
    description="The architecture agent drafts an implementation proposal and its ADR for something that needs design.",
    params={"proposal": Param("int", "Architecture proposal id")},
)
def architecture_proposal(task, params):
    item = ArchitectureProposal.objects.select_related("objective", "product").filter(pk=params["proposal"]).first()
    if item is None:
        raise ActionError("The proposal no longer exists.")
    accepted = ArchitectureProposal.objects.filter(status=ArchitectureProposal.Status.ACCEPTED).order_by("-adr_number")[:10]
    prompt = (
        f"Design request: {item.title}\n\n{item.request}\n\n"
        + (f"Objective: {item.objective.title}\n{item.objective.description}\n\n" if item.objective_id else "")
        + (f"Product: {item.product.name}\n\n" if item.product_id else "")
        + ("Accepted decisions so far:\n" + "\n".join(f"- ADR {adr.adr_number:04d} {adr.title}: {adr.decision[:300]}" for adr in accepted) + "\n\n" if accepted else "")
        + "Write the architecture decision: the context, the implementation proposal (components, data, interfaces, "
        "migration and test plan), the decision in one paragraph, the alternatives considered with why they lose, and the "
        "consequences. Respect the accepted decisions and the knowledge given. Write in English."
    )
    try:
        answer, run = claude.ask(
            claude.worker_agent("architecture"), prompt, ProposalText, title=f"Architecture: {item.title}",
            context=knowledge.context_for(item.product, query=item.title), task=task, action="agents.architecture_proposal",
        )
    except claude.AgentRunError as exc:
        raise ActionError(str(exc)) from exc
    item.context, item.proposal, item.decision = answer.context, answer.proposal, answer.decision
    item.alternatives, item.consequences = answer.alternatives[:12], answer.consequences
    item.status, item.written_by_agent, item.run = ArchitectureProposal.Status.DRAFT, True, run
    item.save()
    return {"proposal": item.pk, "run": run.pk}


@register(
    "engineering.check_standards",
    label="Check dev-standards conformance",
    description="Evaluates every standards rule on every repository and raises a drift alert when one stops passing.",
)
def check_standards(task, params):
    return {"checked": services.check_standards()}
