"""The virtual office floor: who is at their desk, what each agent is doing, and the conversation with them.

People talk to an agent with `send`: while the agent has a dispatched task in flight on the chosen repository
(or on any, when none is chosen) the text reaches that run as an intervention, otherwise it becomes a new task
dispatched to the agent. Agents talk back through `say`, which the dispatch and the GitHub webhooks call as
their work moves.
"""

import logging
import re

from django.db import transaction
from django.utils import timezone

from governance.models import Agent, AgentControl
from work.engine import TaskStateError
from work.models import AgentMessage, Run, Task

from . import dispatch as dispatcher
from . import github
from . import runs as run_actions
from .models import Repository

logger = logging.getLogger(__name__)

REPOSITORY = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")
IN_FLIGHT = (Run.Status.QUEUED, Run.Status.RUNNING)
FLOOR_MESSAGES = 40


class State:
    IDLE = "idle"
    QUEUED = "queued"
    WORKING = "working"
    PAUSED = "paused"


def say(agent, kind, *, task=None, run=None, url="", **params):
    """A status note from the agent. Never fails the caller: a lost note must not lose the work it reports."""
    try:
        return AgentMessage.objects.create(
            agent=agent,
            direction=AgentMessage.Direction.FROM_AGENT,
            kind=kind,
            params=params,
            task=task,
            run=run,
            url=(url or "")[:500],
        )
    except Exception:  # noqa: BLE001
        logger.exception("office: could not record a message from %s", agent)
        return None


def active_run(agent):
    return Run.objects.filter(agent=agent, status__in=IN_FLIGHT).select_related("task").order_by("-started_at").first()


def _task_in_flight(agent, repository=""):
    """The dispatched run a message continues: the latest one, or the one on `repository` when a repository is chosen.

    A GitHub agent works on several repositories at once, so a message for another repository is a new task.
    """
    runs = Run.objects.filter(agent=agent, status__in=IN_FLIGHT, task__isnull=False).select_related("task")
    repository = (repository or "").strip()
    if repository:
        runs = runs.filter(output__repository=repository)
    return runs.order_by("-started_at").first()


def state_of(agent, run, all_paused):
    if all_paused or agent.paused or not agent.user.is_active:
        return State.PAUSED
    if run is None:
        return State.IDLE
    return State.WORKING if run.status == Run.Status.RUNNING else State.QUEUED


def floor():
    all_paused = AgentControl.current().paused
    in_flight = {}
    for run in Run.objects.filter(status__in=IN_FLIGHT).exclude(agent=None).select_related("task").order_by("started_at"):
        in_flight[run.agent_id] = run  # the most recent one wins
    agents = []
    for agent in Agent.objects.select_related("user", "hands_off_to"):
        run = in_flight.get(agent.pk)
        agents.append(
            {
                "id": agent.pk,
                "name": agent.name,
                "job_title": agent.job_title,
                "avatar": agent.avatar,
                "department": agent.department,
                "runtime": agent.runtime,
                "hands_off_to": agent.hands_off_to_id,
                "default_repository": agent.github_repository,
                "state": state_of(agent, run, all_paused),
                "run": (
                    {
                        "id": run.pk,
                        "title": run.label,
                        "url": run.url,
                        "status": run.status,
                        "started_at": run.started_at,
                        "repository": (run.output or {}).get("repository", ""),
                    }
                    if run
                    else None
                ),
            }
        )
    messages = AgentMessage.objects.select_related("agent", "author")[:FLOOR_MESSAGES]
    return {
        "generated_at": timezone.now(),
        "agents_paused": all_paused,
        "agents": agents,
        "messages": [serialize(message) for message in messages],
        "repositories": list(Repository.objects.filter(archived=False).order_by("full_name").values_list("full_name", flat=True)),
    }


def serialize(message):
    author = message.author
    return {
        "id": message.pk,
        "agent": message.agent_id,
        "agent_name": message.agent.name,
        "direction": message.direction,
        "kind": message.kind,
        "text": message.text,
        "params": message.params,
        "author": (author.get_full_name().strip() or author.get_username()) if author else None,
        "task": message.task_id,
        "run": message.run_id,
        "url": message.url,
        "created_at": message.created_at,
    }


def _repository_for(agent, repository):
    repository = (repository or "").strip() or agent.github_repository
    if not repository:
        raise TaskStateError("Choose the repository the agent works on.")
    if not REPOSITORY.match(repository):
        raise TaskStateError("Choose the repository the agent works on.")
    return repository


def send(agent, user, text, repository=""):
    """Hand a message to an agent. Returns the stored message; raises TaskStateError when it cannot be delivered."""
    blocked = agent.dispatch_block()
    if blocked:
        raise dispatcher.AgentUnavailable(blocked)
    run = _task_in_flight(agent, repository)
    if run is not None and run.source == Run.Source.GITHUB:
        with transaction.atomic():
            run_actions.intervene(run, user, text)
            return AgentMessage.objects.create(
                agent=agent, direction=AgentMessage.Direction.TO_AGENT, text=text, author=user, task=run.task, run=run
            )
    first_line = text.strip().splitlines()[0]
    with transaction.atomic():
        task = Task.objects.create(
            title=first_line[:200],
            description=text,
            department=agent.department,
            assignee=agent.user,
            created_by=user,
        )
        message = AgentMessage.objects.create(agent=agent, direction=AgentMessage.Direction.TO_AGENT, text=text, author=user, task=task)
        if agent.runtime == Agent.Runtime.GITHUB:
            dispatcher.dispatch(task, user, repository=_repository_for(agent, repository))
    return message


def hand_off(task, agent, pull_request_url, repository):
    """After a merged pull request of `agent`, give the follow-up to the agent it hands off to (QA after development)."""
    successor = agent.hands_off_to
    if successor is None or successor.pk == agent.pk:
        return None
    if successor.dispatch_block():
        return None
    description = f"Validate the change merged in {pull_request_url}.\n\nOriginal task: {task.title}"
    if task.description.strip():
        description += f"\n\n{task.description.strip()}"
    follow_up = Task.objects.create(
        title=f"{successor.name}: {task.title}"[:200],
        description=description,
        department=successor.department,
        product=task.product,
        assignee=successor.user,
        objective=task.objective,
    )
    say(agent, AgentMessage.Kind.HANDED_OFF, task=task, url=pull_request_url, to=successor.name)
    if successor.runtime == Agent.Runtime.GITHUB:
        try:
            dispatcher.dispatch(follow_up, None, repository=repository or successor.github_repository)
        except (TaskStateError, github.GitHubError):
            logger.exception("office: hand-off of task %s to %s failed", task.pk, successor)
            say(successor, AgentMessage.Kind.UNDELIVERED, task=follow_up)
    return follow_up
