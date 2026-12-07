"""The orchestrator: objective -> proposed plan -> owner approval -> tasks dispatched to agents and people."""

from typing import Literal

from django.db import transaction
from django.utils import timezone
from pydantic import BaseModel, ConfigDict, Field

from governance.models import Agent
from hub import dispatch as hub_dispatch
from hub.github import GitHubError
from work import engine
from work.events import publish
from work.models import Department, Objective, Task

from orchestration import claude, knowledge

DepartmentName = Literal["engineering", "product", "design", "commercial", "marketing", "finance", "customer_success", "operations"]


class PlannedTask(BaseModel):
    model_config = ConfigDict(extra="forbid")

    key: str = Field(description="Short unique id for this task inside the plan, for example t1.")
    title: str
    description: str
    department: DepartmentName
    agent: str | None = Field(description="Exact name of the agent that should do it, or null for a person.")
    acceptance_criteria: list[str]
    depends_on: list[str] = Field(description="Keys of earlier tasks that must finish first.")


class Plan(BaseModel):
    model_config = ConfigDict(extra="forbid")

    summary: str
    tasks: list[PlannedTask]


def team(orchestrator):
    """The agents that report to the orchestrator: the only ones it plans work for."""
    return Agent.objects.select_related("user").filter(reports_to=orchestrator)


def _roster(orchestrator):
    lines = []
    for agent in team(orchestrator).filter(user__is_active=True, paused=False):
        lines.append(
            f"- {agent.name}: department {agent.department}, runtime {agent.runtime}, autonomy level {agent.autonomy_level}. "
            f"{(agent.objectives or agent.description or '').strip()[:400]}"
        )
    return "\n".join(lines) or "- No agent reports to you; every task goes to a person."


def _clean(plan, orchestrator):
    """Keep names of agents on the orchestrator's team and dependencies on earlier tasks only (no cycles, no dangling keys)."""
    names = set(team(orchestrator).values_list("name", flat=True))
    seen, tasks = set(), []
    for item in plan.tasks:
        data = item.model_dump()
        if data["key"] in seen:
            data["key"] = f"{data['key']}-{len(seen)}"
        data["agent"] = data["agent"] if data["agent"] in names else None
        data["depends_on"] = [key for key in data["depends_on"] if key in seen]
        seen.add(data["key"])
        tasks.append(data)
    return {"summary": plan.summary, "tasks": tasks}


def propose(objective, user, client=None):
    if objective.status not in (Objective.Status.DRAFT, Objective.Status.PROPOSED):
        raise engine.TaskStateError("Only a draft objective, or one whose plan was not approved yet, can be planned.")
    agent = claude.worker_agent("orchestrator")
    context = "\n\n".join(
        part
        for part in (
            f"Agents that report to you:\n{_roster(agent)}" if agent else "",
            f"Departments: {', '.join(value for value, _ in Department.choices)}.",
            knowledge.context_for(objective.product, query=objective.title),
        )
        if part
    )
    prompt = (
        f"Objective: {objective.title}\n\n{objective.description}\n\n"
        f"Product: {objective.product.name if objective.product_id else 'none'}.\n\n"
        "Split the objective into the smallest set of tasks that delivers it. Give each task acceptance criteria, "
        "the department that owns it and, when an agent that reports to you fits, that agent's exact name. "
        "Engineering changes go to the agent that opens pull requests. Order tasks so dependencies come first."
    )
    plan, run = claude.ask(agent, prompt, Plan, title=f"Plan: {objective.title}", context=context, client=client)
    objective.plan, objective.plan_run, objective.status = _clean(plan, agent), run, Objective.Status.PROPOSED
    objective.save(update_fields=["plan", "plan_run", "status", "updated_at"])
    publish("objective.plan_proposed", source="orchestration", instance=objective, product=objective.product_id, actor=user, payload={"title": objective.title, "tasks": len(objective.plan["tasks"])})
    return objective


def _description(item):
    criteria = "\n".join(f"- {line}" for line in item["acceptance_criteria"])
    return f"{item['description']}\n\nAcceptance criteria:\n{criteria}".strip()


def approve(objective, user):
    """Create the plan's tasks and dispatch the ones ready for an agent allowed to act after this approval."""
    if objective.status != Objective.Status.PROPOSED or not objective.plan:
        raise engine.TaskStateError("There is no proposed plan to approve.")
    agents = {agent.name: agent for agent in Agent.objects.select_related("user")}
    with transaction.atomic():
        created = {}
        for item in objective.plan["tasks"]:
            agent = agents.get(item["agent"] or "")
            created[item["key"]] = engine.spawn(
                title=item["title"][:200],
                description=_description(item),
                department=item["department"],
                objective=objective,
                product=objective.product,
                assignee=agent.user if agent and not item.get("action") else None,
                action=item.get("action", ""),
                params=item.get("params") or {},
                max_attempts=2 if item.get("action") else 3,
                created_by=user,
                depends_on=[created[key] for key in item["depends_on"] if key in created],
            )
        objective.status = Objective.Status.RUNNING
        objective.save(update_fields=["status", "updated_at"])
    dispatched = dispatch_ready(objective, user)
    return created, dispatched


def dispatch_ready(objective, user=None):
    """Hand every ready task of a running objective to its GitHub agent when its autonomy allows it."""
    if objective is None or objective.status != Objective.Status.RUNNING:
        return []
    sent = []
    for task in objective.tasks.filter(status=Task.Status.TODO, external_ref="", action="").select_related("assignee__os_agent"):
        agent = getattr(task.assignee, "os_agent", None) if task.assignee_id else None
        if agent is None or agent.runtime != Agent.Runtime.GITHUB or agent.autonomy_level < Agent.Autonomy.CONTROLLED:
            continue
        if task.pending_dependencies().exists():
            continue
        try:
            hub_dispatch.dispatch(task, user)
            sent.append(task)
        except (engine.TaskStateError, GitHubError) as exc:
            task.description = f"{task.description}\n\nNot dispatched: {exc}"[:10000]
            task.save(update_fields=["description", "updated_at"])
    return sent


def on_task_done(task):
    """Engine hook: a finished task may unblock the next ones of its objective, and close the report."""
    if task.objective_id:
        objective = task.objective
        dispatch_ready(objective)
        objective.refresh_from_db()
        if objective.status == Objective.Status.DONE and not objective.report:
            objective.report = report(objective)
            objective.save(update_fields=["report", "updated_at"])
            publish("objective.reported", source="orchestration", instance=objective, product=objective.product_id, payload={"title": objective.title, "report": objective.report})


def report(objective):
    lines = [f"{objective.title}: done on {timezone.localdate().isoformat()}."]
    for task in objective.tasks.order_by("created_at"):
        evidence = ", ".join(item.get("url", "") for item in task.evidence)
        who = task.completed_by.get_full_name() or task.completed_by.get_username() if task.completed_by_id else "the queue"
        lines.append(f"- {task.title}: {task.status} by {who}{f' ({evidence})' if evidence else ''}.")
    return "\n".join(lines)
