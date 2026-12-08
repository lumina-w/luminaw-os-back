"""GitHub webhook ingestion: workflow runs of registered agents become runs, merged PRs close their tasks."""

import hashlib
import hmac
import posixpath
import re
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from governance.models import Agent
from work import engine
from work.events import publish
from work.models import AgentMessage, Run, Task

from hub import github, office
from hub.sync import github_integration, log

CLOSING = re.compile(r"\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)", re.IGNORECASE)
RUN_STATUS = {"queued": Run.Status.QUEUED, "requested": Run.Status.QUEUED, "waiting": Run.Status.QUEUED, "pending": Run.Status.QUEUED, "in_progress": Run.Status.RUNNING}
CONCLUSION = {"success": Run.Status.SUCCEEDED, "cancelled": Run.Status.CANCELLED, "skipped": Run.Status.CANCELLED, "neutral": Run.Status.SUCCEEDED}


def signature_valid(body, header):
    secret = settings.GITHUB_WEBHOOK_SECRET
    if not secret or not header or not header.startswith("sha256="):
        return False
    expected = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, header)


def handle(event, payload):
    if event == "workflow_run":
        return workflow_run(payload)
    if event == "pull_request":
        return pull_request(payload)
    if event == "issues":
        return issues(payload)
    return {"ignored": event}


def _agent_for(repo, workflow_file):
    candidates = Agent.objects.filter(runtime=Agent.Runtime.GITHUB, github_workflow=workflow_file)
    return next((agent for agent in candidates if agent.github_repository in ("", repo)), None)


STARTED = ("in_progress", "completed")


def workflow_run(payload):
    data = payload.get("workflow_run") or {}
    repo = (payload.get("repository") or {}).get("full_name", "")
    result = apply_workflow_run(repo, data)
    if "run" in result:
        log(github_integration(), "webhook workflow_run", detail=f"{repo} {result['agent']} {result['status']}")
    return {key: value for key, value in result.items() if key != "agent"}


def apply_workflow_run(repo, data):
    """Bring the run of a registered agent's workflow up to date with GitHub's view of it.

    GitHub may deliver `requested` after `completed`, and every caller fires its workflow for comments and CI
    runs the agent skips. So a run is only created or matched to a dispatch once the workflow really started,
    and a skipped one is forgotten whatever order its events arrived in.
    """
    agent = _agent_for(repo, posixpath.basename(data.get("path", "")))
    if agent is None:
        return {"ignored": "workflow of no registered agent"}
    external_id = str(data.get("id", ""))
    completed = data.get("status") == "completed"
    status = CONCLUSION.get(data.get("conclusion"), Run.Status.FAILED) if completed else RUN_STATUS.get(data.get("status"), Run.Status.RUNNING)
    with transaction.atomic():
        run = Run.objects.select_for_update().filter(source=Run.Source.GITHUB, external_id=external_id).first()
        if completed and data.get("conclusion") == "skipped":
            # The caller's job filter skipped it (a comment or label not meant for the agent): no work happened.
            if run is not None:
                _forget(run)
            return {"ignored": "skipped workflow run"}
        if run is None:
            if data.get("status") not in STARTED:
                return {"ignored": "workflow run not started"}
            # The oldest dispatch still waiting for its workflow is the one this run serves.
            run = (
                Run.objects.select_for_update()
                .filter(source=Run.Source.GITHUB, agent=agent, external_id="", status=Run.Status.QUEUED, output__repository=repo)
                .order_by("started_at")
                .first()
            ) or Run(source=Run.Source.GITHUB, agent=agent, output={"repository": repo})
        previous = run.status if run.pk else None
        was_finished = run.status in Run.FINISHED
        run.external_id = external_id
        run.agent = agent
        run.title = run.title or (data.get("display_title") or data.get("name") or "")[:200]
        run.url = data.get("html_url", "")[:500]
        run.status = status
        run.started_at = github.parse_time(data.get("run_started_at")) or run.started_at or timezone.now()
        run.finished_at = github.parse_time(data.get("updated_at")) if status in Run.FINISHED else None
        run.output = {**(run.output or {}), "repository": repo, "workflow": data.get("name", ""), "conclusion": data.get("conclusion")}
        run.save()
        if status != previous:
            _announce(agent, run, status)
        if status in Run.FINISHED and not was_finished:
            publish("agent.run_finished", source="github", instance=run, object_type="run", payload={"agent": agent.name, "status": status, "url": run.url})
    return {"run": run.pk, "status": status, "agent": agent.name}


def _forget(run):
    """Undo what a skipped workflow run left: a dispatch waits again for its workflow, anything else goes."""
    AgentMessage.objects.filter(run=run, kind__in=ANNOUNCE.values()).delete()
    if run.task_id is None:
        run.delete()
        return
    output = run.output or {}
    run.external_id, run.status, run.finished_at = "", Run.Status.QUEUED, None
    if output.get("issue"):
        run.url = f"https://github.com/{output.get('repository', '')}/issues/{output['issue']}"
    run.output = {key: value for key, value in output.items() if key not in ("workflow", "conclusion")}
    run.save()


def reconcile_runs(now=None, client_factory=github.GitHubClient, grace=timedelta(minutes=10)):
    """Ask GitHub for the state of agent runs still in flight, for webhook deliveries that were lost or reordered."""
    now = now or timezone.now()
    stale = list(
        Run.objects.filter(source=Run.Source.GITHUB, status__in=(Run.Status.QUEUED, Run.Status.RUNNING), started_at__lt=now - grace)
        .exclude(external_id="")
        .values_list("external_id", "output")
    )
    if not stale or not github.configured():
        return 0
    updated = 0
    with client_factory() as client:
        for external_id, output in stale:
            repo = (output or {}).get("repository", "")
            if not repo:
                continue
            try:
                data = client.workflow_run(repo, external_id)
            except github.GitHubError as exc:
                log(github_integration(), f"reconcile run {external_id}", ok=False, detail=str(exc))
                continue
            apply_workflow_run(repo, data)
            updated += 1
    return updated


ANNOUNCE = {
    Run.Status.RUNNING: AgentMessage.Kind.STARTED,
    Run.Status.SUCCEEDED: AgentMessage.Kind.SUCCEEDED,
    Run.Status.FAILED: AgentMessage.Kind.FAILED,
    Run.Status.CANCELLED: AgentMessage.Kind.CANCELLED,
}


def _announce(agent, run, status):
    kind = ANNOUNCE.get(status)
    if kind:
        office.say(agent, kind, task=run.task, run=run, url=run.url, title=run.label)


def _agent_of(task):
    return getattr(task.assignee, "os_agent", None) if task.assignee_id else None


def pull_request(payload):
    pr = payload.get("pull_request") or {}
    repo = (payload.get("repository") or {}).get("full_name", "")
    action = payload.get("action")
    numbers = {int(number) for number in CLOSING.findall(pr.get("body") or "")}
    tasks = list(Task.objects.filter(external_ref__in=[f"{repo}#{number}" for number in numbers]).select_related("assignee"))
    if not tasks:
        return {"ignored": "no linked task"}
    link = {"label": f"PR #{pr.get('number')}", "url": pr.get("html_url", "")}
    for task in tasks:
        agent = _agent_of(task)
        if link not in task.evidence:
            task.evidence = list(task.evidence) + [link]
            task.save(update_fields=["evidence", "updated_at"])
            if agent and action in ("opened", "ready_for_review", "edited", "reopened"):
                office.say(agent, AgentMessage.Kind.PR_OPENED, task=task, url=link["url"], number=pr.get("number"))
                _link_run(task, pr.get("number"))
        if action == "closed" and pr.get("merged") and task.status not in Task.CLOSED:
            with transaction.atomic():
                engine.complete(task, task.assignee)
                publish("github.pull_request_merged", source="github", instance=task, product=task.product_id, payload={"pull_request": link["url"], "base": (pr.get("base") or {}).get("ref", "")})
            if agent:
                office.say(agent, AgentMessage.Kind.PR_MERGED, task=task, url=link["url"], number=pr.get("number"))
                office.hand_off(task, agent, link["url"], repo)
    log(github_integration(), f"webhook pull_request {action}", detail=f"{repo} #{pr.get('number')}")
    return {"tasks": [task.pk for task in tasks]}


def _link_run(task, number):
    """Interventions on this task's run go to its pull request from now on."""
    run = task.runs.filter(source=Run.Source.GITHUB).order_by("-started_at").first()
    if run is not None and number:
        run.output = {**(run.output or {}), "pull_request": number}
        run.save(update_fields=["output"])


def issues(payload):
    """An agent that closes its dispatched issue as completed (QA that passed) closes the task."""
    issue = payload.get("issue") or {}
    repo = (payload.get("repository") or {}).get("full_name", "")
    if payload.get("action") != "closed" or issue.get("state_reason") != "completed" or issue.get("pull_request"):
        return {"ignored": "not a completed issue"}
    task = Task.objects.filter(external_ref=f"{repo}#{issue.get('number')}").select_related("assignee").first()
    if task is None or task.status in Task.CLOSED or task.automated:
        return {"ignored": "no open linked task"}
    with transaction.atomic():
        engine.complete(task, task.assignee)
    log(github_integration(), "webhook issues closed", detail=f"{repo} #{issue.get('number')}")
    return {"task": task.pk}
