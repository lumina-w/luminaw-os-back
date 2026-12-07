"""Hand a task to an agent. A GitHub agent gets an issue labelled with its trigger label; pausing blocks it."""

from django.db import transaction
from django.utils import timezone

from work.engine import TaskStateError
from work.events import publish
from work.models import AgentMessage, Run, Task

from hub import github, office


class AgentUnavailable(TaskStateError):
    pass


def agent_of(task):
    agent = getattr(task.assignee, "os_agent", None) if task.assignee_id else None
    if agent is None:
        raise TaskStateError("Assign the task to an agent first.")
    return agent


def issue_body(task):
    lines = [task.description.strip()] if task.description.strip() else []
    if task.objective_id:
        lines.append(f"Objective: {task.objective.title}")
    lines.append(f"Lúmina OS task #{task.pk}")
    return "\n\n".join(lines)


def dispatch(task, user, client_factory=None, now=None, repository=""):
    """Open the agent's issue and record a queued run. Raises TaskStateError when it cannot be dispatched.

    `repository` overrides the agent's own repository, for agents that work across repositories.
    """
    now = now or timezone.now()
    agent = agent_of(task)
    blocked = agent.dispatch_block()
    if blocked:
        raise AgentUnavailable(blocked)
    if task.automated or task.status not in (Task.Status.TODO, Task.Status.BLOCKED):
        raise TaskStateError("Only an open task for a person or agent can be dispatched.")
    if task.external_ref:
        raise TaskStateError("This task was already dispatched.")
    if task.pending_dependencies().exists():
        raise TaskStateError("This task waits for its dependencies.")
    if agent.runtime != agent.Runtime.GITHUB:
        raise TaskStateError("Only GitHub agents take dispatched issues; worker agents run from the queue.")
    repository = repository or agent.github_repository
    if not (repository and agent.github_label):
        raise TaskStateError("Set the agent's repository and label first.")
    if not github.configured():
        raise TaskStateError("The GitHub App is not configured.")
    with (client_factory or github.GitHubClient)() as client:
        client.ensure_label(repository, agent.github_label)
        issue = client.create_issue(repository, task.title, issue_body(task), [agent.github_label])
    with transaction.atomic():
        task.external_ref = f"{repository}#{issue['number']}"
        task.evidence = list(task.evidence) + [{"label": f"Issue #{issue['number']}", "url": issue["html_url"]}]
        task.status = Task.Status.IN_PROGRESS
        task.save(update_fields=["external_ref", "evidence", "status", "updated_at"])
        run = Run.objects.create(
            task=task,
            agent=agent,
            source=Run.Source.GITHUB,
            status=Run.Status.QUEUED,
            title=task.title,
            url=issue["html_url"],
            started_at=now,
            output={"repository": repository, "issue": issue["number"]},
        )
        office.say(agent, AgentMessage.Kind.ACCEPTED, task=task, run=run, url=issue["html_url"], issue=task.external_ref)
        publish("agent.dispatched", source="hub", instance=task, product=task.product_id, actor=user, payload={"agent": agent.name, "issue": task.external_ref})
    return run
