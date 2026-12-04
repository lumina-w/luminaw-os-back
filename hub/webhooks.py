"""GitHub webhook ingestion: workflow runs of registered agents become runs, merged PRs close their tasks."""

import hashlib
import hmac
import posixpath
import re

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from governance.models import Agent
from work import engine
from work.events import publish
from work.models import Run, Task

from . import github
from .sync import github_integration, log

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
    return {"ignored": event}


def _agent_for(repo, workflow_file):
    candidates = Agent.objects.filter(runtime=Agent.Runtime.GITHUB, github_workflow=workflow_file)
    return next((agent for agent in candidates if agent.github_repository in ("", repo)), None)


def workflow_run(payload):
    data = payload.get("workflow_run") or {}
    repo = (payload.get("repository") or {}).get("full_name", "")
    agent = _agent_for(repo, posixpath.basename(data.get("path", "")))
    if agent is None:
        return {"ignored": "workflow of no registered agent"}
    external_id = str(data.get("id", ""))
    status = CONCLUSION.get(data.get("conclusion"), Run.Status.FAILED) if data.get("status") == "completed" else RUN_STATUS.get(data.get("status"), Run.Status.RUNNING)
    with transaction.atomic():
        run = Run.objects.select_for_update().filter(source=Run.Source.GITHUB, external_id=external_id).first()
        if run is None:
            # The oldest dispatch still waiting for its workflow is the one this run serves.
            run = (
                Run.objects.select_for_update()
                .filter(source=Run.Source.GITHUB, agent=agent, external_id="", status=Run.Status.QUEUED, output__repository=repo)
                .order_by("started_at")
                .first()
            ) or Run(source=Run.Source.GITHUB, agent=agent, output={"repository": repo})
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
        if status in Run.FINISHED and not was_finished:
            publish("agent.run_finished", source="github", instance=run, object_type="run", payload={"agent": agent.name, "status": status, "url": run.url})
    log(github_integration(), "webhook workflow_run", detail=f"{repo} {agent.name} {status}")
    return {"run": run.pk, "status": status}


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
        if link not in task.evidence:
            task.evidence = list(task.evidence) + [link]
            task.save(update_fields=["evidence", "updated_at"])
        if action == "closed" and pr.get("merged") and task.status not in Task.CLOSED:
            with transaction.atomic():
                engine.complete(task, task.assignee)
                publish("github.pull_request_merged", source="github", instance=task, product=task.product_id, payload={"pull_request": link["url"], "base": (pr.get("base") or {}).get("ref", "")})
    log(github_integration(), f"webhook pull_request {action}", detail=f"{repo} #{pr.get('number')}")
    return {"tasks": [task.pk for task in tasks]}
