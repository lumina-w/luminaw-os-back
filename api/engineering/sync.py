"""Engineering history from GitHub: releases, deployments and the daily test health of each repository.
Called by hub.sync for every repository it refreshes."""

from django.db import transaction
from django.utils import timezone

from hub import github

from engineering.models import Deployment, Release, TestSnapshot

FAILED = {"failure", "timed_out", "cancelled", "action_required", "startup_failure"}
STATES = {choice for choice, _ in Deployment.Status.choices}
SETTLED = {Deployment.Status.SUCCESS, Deployment.Status.FAILURE, Deployment.Status.ERROR, Deployment.Status.INACTIVE}
PAGE = 10  # the sync runs every 15 minutes; older entries are already stored


def sync_history(client, repo, check_runs, now):
    name = repo.full_name
    with transaction.atomic():
        for item in client.releases(name, PAGE) or []:
            published = github.parse_time(item.get("published_at"))
            if published is None:  # a draft release
                continue
            Release.objects.update_or_create(
                repository=repo, tag=item["tag_name"][:100],
                defaults={"name": (item.get("name") or "")[:200], "url": item["html_url"], "prerelease": item.get("prerelease", False), "notes": (item.get("body") or "")[:5000], "published_at": published},
            )
    settled = set(Deployment.objects.filter(repository=repo, status__in=SETTLED).values_list("external_id", flat=True))
    for item in client.deployments(name, PAGE) or []:
        if item["id"] in settled:
            continue
        latest = client.deployment_status(name, item["id"]) or {}
        state = latest.get("state", "unknown")
        Deployment.objects.update_or_create(
            repository=repo, external_id=item["id"],
            defaults={
                "environment": (item.get("environment") or "")[:60],
                "ref": (item.get("ref") or "")[:200],
                "sha": (item.get("sha") or "")[:40],
                "creator": ((item.get("creator") or {}).get("login") or "")[:100],
                "status": state if state in STATES else Deployment.Status.UNKNOWN,
                "url": (latest.get("environment_url") or latest.get("target_url") or "")[:300],
                "created_at": github.parse_time(item["created_at"]),
                "updated_at": github.parse_time(latest.get("updated_at") or item["updated_at"]),
            },
        )
    completed = [run for run in check_runs if run.get("status") == "completed" and run.get("conclusion") != "skipped"]
    failing = sorted({(run.get("name") or "")[:120] for run in completed if run.get("conclusion") in FAILED})
    TestSnapshot.objects.update_or_create(
        repository=repo, taken_on=timezone.localdate(now),
        defaults={"total": len(completed), "failed": sum(run.get("conclusion") in FAILED for run in completed), "passed": sum(run.get("conclusion") == "success" for run in completed), "failing": failing},
    )
