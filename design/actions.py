"""The design agent (autonomy 1): UI and accessibility reviews and feature requirements, as drafts the owner approves."""

from typing import Literal

from pydantic import BaseModel, ConfigDict

from orchestration import claude, knowledge
from work.actions import ActionError, Param, register

from design.models import DesignReview


class Finding(BaseModel):
    model_config = ConfigDict(extra="forbid")

    severity: Literal["critical", "high", "medium", "low"]
    title: str
    detail: str
    guideline: str


class Requirement(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str
    detail: str
    acceptance_criteria: list[str]


class ReviewText(BaseModel):
    model_config = ConfigDict(extra="forbid")

    summary: str
    findings: list[Finding]
    requirements: list[Requirement]


ASK = {
    DesignReview.Kind.UI: "Review the UI described: consistency with the design system (@lumina-w/w-ui is the only source of components, tokens and icons), hierarchy, states, copy and responsive layout. List findings with severity and the guideline each one breaks; leave requirements empty.",
    DesignReview.Kind.ACCESSIBILITY: "Review accessibility against WCAG 2.2 AA: contrast, keyboard, focus, labels, landmarks, motion and errors. List findings with severity and the WCAG criterion as guideline; leave requirements empty.",
    DesignReview.Kind.REQUIREMENTS: "Write the UX requirements of this feature: flows, states (empty, loading, error), copy in English and Spanish, accessibility and the w-ui components to use. Each requirement with testable acceptance criteria; leave findings empty.",
}


@register(
    "agents.design_review",
    label="UI review, accessibility review or feature requirements (design agent)",
    description="The design agent reviews a product's UI or accessibility, or writes a feature's UX requirements, as a draft for approval.",
    params={"review": Param("int", "Design review id")},
)
def design_review(task, params):
    review = DesignReview.objects.select_related("product", "objective").filter(pk=params["review"]).first()
    if review is None:
        raise ActionError("The review no longer exists.")
    prompt = (
        f"{review.get_kind_display()}: {review.title}\n\n{review.request}\n\n"
        + (f"Reference URL: {review.url}\n\n" if review.url else "")
        + (f"Objective: {review.objective.title}\n{review.objective.description}\n\n" if review.objective_id else "")
        + ASK[review.kind]
        + " Use only what the request and the knowledge given say; when something cannot be judged from them, say so in the summary. Write in Spanish."
    )
    try:
        answer, run = claude.ask(
            claude.worker_agent("design"), prompt, ReviewText, title=f"Design: {review.title}",
            context=knowledge.context_for(review.product, query=review.title), task=task, action="agents.design_review",
        )
    except claude.AgentRunError as exc:
        raise ActionError(str(exc)) from exc
    review.summary = answer.summary
    review.findings = [item.model_dump() for item in answer.findings[:50]]
    review.requirements = [item.model_dump() for item in answer.requirements[:50]]
    review.status, review.written_by_agent, review.run = DesignReview.Status.DRAFT, True, run
    review.save()
    return {"review": review.pk, "run": run.pk}
