"""Cross-department workflows. A workflow turns its inputs into an objective whose plan names each department's
step, the agent or queue action that does it and what it waits for; the orchestrator creates the tasks and hands
each one on as its dependencies finish, exactly as with a plan Claude proposed and the owner approved."""

from dataclasses import dataclass, field

from django.db import transaction

from governance.models import Agent
from hub.models import Repository
from work.models import Objective

from autonomy.models import WorkflowRun


class WorkflowInputError(ValueError):
    """An input is missing or does not exist; the message is shown to people."""


@dataclass
class Step:
    key: str
    title: str
    department: str
    description: str
    criteria: list[str]
    depends_on: list[str] = field(default_factory=list)
    agent: Agent | None = None
    action: str = ""
    params: dict = field(default_factory=dict)

    def plan_item(self):
        return {
            "key": self.key, "title": self.title[:200], "description": self.description, "department": self.department,
            "agent": self.agent.name if self.agent else None, "acceptance_criteria": self.criteria, "depends_on": self.depends_on,
            "action": self.action, "params": self.params,
        }


@dataclass
class Workflow:
    key: str
    label: str
    description: str
    inputs: dict  # name -> {"type": "product" | "int" | "str" | "text", "label": str, "required": bool}
    build: object  # (inputs, user) -> (title, description, product, steps)


def _developer():
    """The GitHub agent that opens pull requests: the one that hands its work to QA, else any engineering GitHub agent."""
    agents = Agent.objects.filter(runtime=Agent.Runtime.GITHUB, paused=False, user__is_active=True).select_related("hands_off_to")
    return agents.exclude(hands_off_to=None).first() or agents.filter(department="engineering").first()


def _feature(inputs, user):
    from design.models import DesignReview
    from marketing.models import ContentItem
    from os_ui.models import Product

    product = Product.objects.filter(pk=inputs["product"]).first()
    if product is None:
        raise WorkflowInputError("That product does not exist.")
    title, idea = inputs["title"].strip(), inputs["description"].strip()
    review = DesignReview.objects.create(product=product, kind=DesignReview.Kind.REQUIREMENTS, title=title[:200], request=idea, created_by=user)
    announcement = ContentItem.objects.create(
        product=product, channel="linkedin", kind="post", title=f"Release: {title}"[:200], brief=f"Announce this new feature of {product.name}: {idea}", created_by=user,
    )
    repository = Repository.objects.filter(product=product, archived=False).order_by("full_name").first()
    developer = _developer()
    issue = Step("issue", f"Feature issue: {title}", "product", idea, ["An issue with the why, the expected behavior and testable acceptance criteria."])
    if repository is not None:
        issue.action, issue.params = "agents.draft_issue", {"repository": repository.full_name}
    steps = [
        issue,
        Step("ux", f"UX requirements: {title}", "design", idea, ["Flows, states and copy in English and Spanish, with w-ui components."], action="agents.design_review", params={"review": review.pk}),
        Step("build", f"Build: {title}", "engineering", f"{idea}\n\nFollow the issue and the approved UX requirements.", ["A pull request to dev with tests, green CI."], depends_on=["issue", "ux"], agent=developer),
        Step("qa", f"QA: {title}", "engineering", "Test the merged change end to end.", ["Acceptance criteria verified in dev and stg."], depends_on=["build"], agent=developer.hands_off_to if developer else None),
        Step("deploy", f"Deploy to production: {title}", "operations", "Promote stg to main once QA passes.", ["The owner approved the production deploy.", "Release notes published."], depends_on=["qa"]),
        Step("announce", f"Announce: {title}", "marketing", "The marketing agent drafts the announcement; the owner approves it before it is published.", ["An approved announcement in the calendar."], depends_on=["deploy"], action="agents.draft_content", params={"content": announcement.pk}),
    ]
    return f"Feature: {title}", idea, product, steps


def _cancellation(inputs, user):
    from support.models import Cancellation

    cancellation = Cancellation.objects.select_related("product").filter(pk=inputs["cancellation"]).first()
    if cancellation is None:
        raise WorkflowInputError("That cancellation does not exist.")
    who = cancellation.customer
    steps = [
        Step("analysis", f"Cancellation analysis: {who}", "customer_success", "Why the customer left and whether they can be recovered; a recoverable one gets a recovery proposal.", ["The analysis is recorded on the cancellation."], action="agents.cancellation_analysis", params={"cancellation": cancellation.pk}),
        Step("finance", f"Revenue impact: {who}", "finance", "Check the subscription revenue, open invoices and refunds this cancellation affects.", ["MRR and receivables reviewed; refunds or credits recorded."]),
        Step("recovery", f"Recovery follow-up: {who}", "commercial", "Send the recovery proposal once the owner approves it, and follow up.", ["The proposal was approved and sent, or the customer said no."], depends_on=["analysis"]),
        Step("result", f"Cancellation result: {who}", "customer_success", "Record whether the customer was recovered or lost, with the reason.", ["The cancellation is closed as recovered or lost."], depends_on=["recovery", "finance"]),
    ]
    return f"Cancellation: {who}", f"The cancellation process of {who}.", cancellation.product, steps


def _delivery(inputs, user):
    from projects.models import ClientProject

    project = ClientProject.objects.select_related("client", "product").filter(pk=inputs["project"]).first()
    if project is None:
        raise WorkflowInputError("That project does not exist.")
    client = project.client.name
    steps = [
        Step("acceptance", f"Deliverables accepted: {project.name}", "engineering", "Confirm with the client that every deliverable and milestone was accepted.", ["Every deliverable marked accepted."]),
        Step("report", f"Final report: {project.name}", "product", "Write the final client report and get it approved before sending it.", ["The final report was approved and sent."], depends_on=["acceptance"]),
        Step("invoice", f"Final invoice: {project.name}", "finance", "Issue the invoice of the last milestone and follow its payment.", ["The final invoice was issued."], depends_on=["acceptance"]),
        Step("satisfaction", f"Satisfaction survey: {client}", "customer_success", "Ask the client for a satisfaction score and record it.", ["A CSAT or NPS answer recorded."], depends_on=["report"]),
        Step("next", f"Next opportunity: {client}", "commercial", "Look for the renewal, support contract or next project with the client.", ["An opportunity opened, or the reason there is none."], depends_on=["satisfaction", "invoice"]),
    ]
    return f"Project delivery: {project.name}", f"Closing {project.name} for {client}.", project.product, steps


REGISTRY = {
    workflow.key: workflow
    for workflow in [
        Workflow(
            "feature_development", "Feature development", "Issue and UX requirements, build, QA, production deploy and the release announcement.",
            {"product": {"type": "product", "label": "Product", "required": True}, "title": {"type": "str", "label": "Feature", "required": True}, "description": {"type": "text", "label": "What it must do and why", "required": True}},
            _feature,
        ),
        Workflow(
            "cancellation_recovery", "Cancellation", "Customer success analysis, revenue impact, recovery proposal and the result.",
            {"cancellation": {"type": "int", "label": "Cancellation", "required": True}},
            _cancellation,
        ),
        Workflow(
            "project_delivery", "Project delivery", "Acceptance, final report, final invoice, satisfaction survey and the next opportunity.",
            {"project": {"type": "int", "label": "Client project", "required": True}},
            _delivery,
        ),
    ]
}


def clean_inputs(workflow, raw):
    values = {}
    for name, spec in workflow.inputs.items():
        value = raw.get(name)
        if value in (None, ""):
            if spec["required"]:
                raise WorkflowInputError("A required input of the workflow is missing.")
            continue
        if spec["type"] in ("product", "int"):
            try:
                value = int(value)
            except (TypeError, ValueError):
                raise WorkflowInputError("That input of the workflow must be a number.") from None
        else:
            value = str(value)[:4000]
        values[name] = value
    return values


def start(key, raw_inputs, user, *, approve=True):
    """Create the workflow's objective and plan; approving it (the default) creates and hands out the tasks."""
    from orchestration import orchestrator

    workflow = REGISTRY.get(key)
    if workflow is None:
        raise WorkflowInputError("That workflow does not exist.")
    inputs = clean_inputs(workflow, raw_inputs)
    with transaction.atomic():
        title, description, product, steps = workflow.build(inputs, user)
        objective = Objective.objects.create(
            title=title[:200], description=description, product=product, created_by=user, status=Objective.Status.PROPOSED,
            plan={"summary": workflow.description, "tasks": [step.plan_item() for step in steps]},
        )
        run = WorkflowRun.objects.create(template=key, objective=objective, inputs=inputs, started_by=user)
    if approve:
        orchestrator.approve(objective, user)
    return run
