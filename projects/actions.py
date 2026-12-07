"""Agent work on client projects: the product agent writes stories from the requirements and the sprint
report for the client. Both land as drafts that a person approves."""

from pydantic import BaseModel, ConfigDict

from orchestration import claude, knowledge
from work.actions import ActionError, Param, register

from projects import services
from projects.models import ClientProject, SprintReport


class StoryDraft(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str
    description: str
    acceptance_criteria: list[str]
    points: int


class Backlog(BaseModel):
    model_config = ConfigDict(extra="forbid")

    stories: list[StoryDraft]


class ReportText(BaseModel):
    model_config = ConfigDict(extra="forbid")

    body: str


@register(
    "agents.write_stories",
    label="Write user stories (product agent)",
    description="The product agent turns a client project's requirements into backlog stories with acceptance criteria and points.",
    params={"project": Param("int", "Client project id")},
)
def write_stories(task, params):
    project = ClientProject.objects.select_related("client", "product").filter(pk=params["project"]).first()
    if project is None:
        raise ActionError("The project no longer exists.")
    if not project.requirements.strip():
        raise ActionError("The project has no requirements to write stories from.")
    existing = list(project.stories.values_list("task__title", flat=True))
    prompt = (
        f"Client: {project.client.name}\nProject: {project.name}\n\nRequirements:\n{project.requirements}\n\n"
        + (f"Stories already in the backlog (do not repeat them):\n" + "\n".join(f"- {title}" for title in existing) + "\n\n" if existing else "")
        + "Write the user stories for the product backlog. Each one: a short title, a description in the form "
        "'As a ... I want ... so that ...', testable acceptance criteria, and points on the Fibonacci scale (1, 2, 3, 5, 8, 13)."
    )
    try:
        backlog, run = claude.ask(
            claude.worker_agent("product"), prompt, Backlog, title=f"Stories: {project.name}",
            context=knowledge.context_for(project.product, query=project.name), task=task, action="agents.write_stories",
        )
    except claude.AgentRunError as exc:
        raise ActionError(str(exc)) from exc
    created = [
        services.add_story(
            project, task.created_by, title=item.title, description=item.description,
            acceptance_criteria=item.acceptance_criteria, points=max(item.points, 0) or None, written_by_agent=True,
        ).pk
        for item in backlog.stories[:40]
    ]
    return {"stories": created, "run": run.pk}


def compose_report(sprint, client=None):
    """The sprint's client report: the product agent writes it from the facts when available, the facts alone otherwise."""
    facts = services.sprint_facts(sprint)
    body, run, by_agent = services.plain_report(facts), None, False
    agent = claude.worker_agent("product")
    if agent is not None:
        prompt = (
            f"Facts of the sprint:\n{facts}\n\nWrite the progress report for the client, in Spanish, in a clear and honest tone: "
            "what was completed, what moves to the next sprint and why, deliverables and the next milestone. "
            "Use only these facts; never promise dates that are not in them."
        )
        try:
            answer, run = claude.ask(agent, prompt, ReportText, title=f"Client report: {sprint}", client=client, action="agents.sprint_report")
            body, by_agent = answer.body, True
        except claude.AgentRunError:
            pass  # the facts alone are still a correct report
    report, _ = SprintReport.objects.update_or_create(
        sprint=sprint,
        defaults={"body": body, "status": SprintReport.Status.DRAFT, "written_by_agent": by_agent, "run": run, "approved_by": None, "approved_at": None, "sent_at": None},
    )
    return report
