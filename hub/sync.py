"""Scheduled reads that keep the hub's integrations and the GitHub snapshot current."""

import logging

from django.db import transaction
from django.utils import timezone

from integrations.models import ProductSource
from integrations.selectors import Health as SourceHealth
from integrations.selectors import source_health

from hub import details, github
from hub.models import Dependency, Integration, IntegrationActivity, PullRequest, Repository, SecurityAlert

logger = logging.getLogger(__name__)

GITHUB_NAME = "GitHub"
SEVERITIES = {choice for choice, _ in SecurityAlert.Severity.choices}
SOURCE_HEALTH = {
    SourceHealth.HEALTHY: Integration.Health.OK,
    SourceHealth.RECONCILING: Integration.Health.OK,
    SourceHealth.PENDING: Integration.Health.UNKNOWN,
    SourceHealth.STALE: Integration.Health.DEGRADED,
    SourceHealth.DEGRADED: Integration.Health.DEGRADED,
    SourceHealth.CIRCUIT_OPEN: Integration.Health.DOWN,
    SourceHealth.DISABLED: Integration.Health.UNCONFIGURED,
}


def log(integration, action, ok=True, detail=""):
    IntegrationActivity.objects.create(integration=integration, action=action, ok=ok, detail=detail[:300])


def github_integration():
    integration, _ = Integration.objects.get_or_create(
        name=GITHUB_NAME,
        defaults={
            "kind": Integration.Kind.GITHUB,
            "credential_ref": "env:GITHUB_APP_PRIVATE_KEY",
            "scopes": ["contents:read", "pull_requests:read", "checks:read", "actions:write", "issues:write", "security_events:read"],
        },
    )
    return integration


def sync_product_sources(now=None):
    """One hub integration per product source, with the source's health."""
    now = now or timezone.now()
    for source in ProductSource.objects.select_related("product"):
        health = source_health(source)
        Integration.objects.update_or_create(
            product_source=source,
            defaults={
                "name": f"{source.name} ({source.slug})",
                "kind": Integration.Kind.PRODUCT,
                "product": source.product,
                "credential_ref": "env:INTEGRATIONS_SIGNING_KEY",
                "enabled": source.enabled,
                "health": SOURCE_HEALTH.get(health["state"], Integration.Health.UNKNOWN),
                "health_detail": f"state={health['state']} contract={health['contract_version'] or '-'}",
                "last_checked_at": now,
            },
        )


def _ci_status(check_runs):
    if not check_runs:
        return Repository.CI.UNKNOWN
    if any(run.get("status") != "completed" for run in check_runs):
        return Repository.CI.PENDING
    failed = {"failure", "timed_out", "cancelled", "action_required", "startup_failure"}
    if any(run.get("conclusion") in failed for run in check_runs):
        return Repository.CI.FAILURE
    return Repository.CI.SUCCESS


def _alert_fields(kind, item):
    if kind == "dependabot":
        advisory = item.get("security_advisory") or {}
        severity = (advisory.get("severity") or "unknown").lower()
        summary = advisory.get("summary") or item.get("dependency", {}).get("package", {}).get("name", "")
    elif kind == "code_scanning":
        rule = item.get("rule") or {}
        severity = (rule.get("security_severity_level") or rule.get("severity") or "unknown").lower()
        summary = rule.get("description") or rule.get("id", "")
    else:
        severity = "high"
        summary = item.get("secret_type_display_name") or item.get("secret_type", "")
    return {
        "severity": severity if severity in SEVERITIES else "unknown",
        "summary": summary[:300],
        "url": item.get("html_url", ""),
        "opened_at": github.parse_time(item.get("created_at")) or timezone.now(),
    }


def sync_repository(client, data, now):
    repo, _ = Repository.objects.update_or_create(
        full_name=data["full_name"],
        defaults={
            "html_url": data["html_url"],
            "default_branch": data.get("default_branch") or "main",
            "private": data.get("private", True),
            "archived": data.get("archived", False),
        },
    )
    name = repo.full_name
    pulls = client.open_pulls(name)
    with transaction.atomic():
        PullRequest.objects.filter(repository=repo).exclude(number__in=[pr["number"] for pr in pulls]).delete()
        for pr in pulls:
            PullRequest.objects.update_or_create(
                repository=repo,
                number=pr["number"],
                defaults={
                    "title": pr["title"][:300],
                    "author": (pr.get("user") or {}).get("login", ""),
                    "url": pr["html_url"],
                    "draft": pr.get("draft", False),
                    "base": (pr.get("base") or {}).get("ref", ""),
                    "opened_at": github.parse_time(pr["created_at"]),
                    "updated_at": github.parse_time(pr["updated_at"]),
                },
            )
    repo.open_pr_count = len(pulls)
    repo.open_issue_count = max(data.get("open_issues_count", 0) - len(pulls), 0)
    details.sync_details(client, repo)
    check_runs = client.check_runs(name, repo.default_branch)
    repo.ci_status = _ci_status(check_runs)
    repo.ci_branch = repo.default_branch
    release = client.latest_release(name)
    repo.latest_release = (release or {}).get("tag_name", "")
    repo.latest_release_at = github.parse_time((release or {}).get("published_at"))

    for kind in ("dependabot", "code_scanning", "secret_scanning"):
        items = client.alerts(name, kind)
        if items is None:
            continue
        with transaction.atomic():
            SecurityAlert.objects.filter(repository=repo, kind=kind).exclude(number__in=[item["number"] for item in items]).delete()
            for item in items:
                SecurityAlert.objects.update_or_create(repository=repo, kind=kind, number=item["number"], defaults=_alert_fields(kind, item))

    manifest = client.package_json(name)
    if manifest is not None:
        declared = {}
        for section, dev in (("dependencies", False), ("devDependencies", True)):
            for package, version in (manifest.get(section) or {}).items():
                if isinstance(version, str):
                    declared[package] = (version[:100], dev)
        with transaction.atomic():
            Dependency.objects.filter(repository=repo).exclude(name__in=declared).delete()
            for package, (version, dev) in declared.items():
                Dependency.objects.update_or_create(repository=repo, name=package[:214], defaults={"version": version, "dev": dev})
    from engineering.sync import sync_history

    sync_history(client, repo, check_runs, now)
    repo.synced_at = now
    repo.save()
    return repo


def sync_github(now=None, client_factory=github.GitHubClient):
    """Refresh every repository of the installation. Returns the number synced, or None when not configured."""
    now = now or timezone.now()
    integration = github_integration()
    if not github.configured():
        Integration.objects.filter(pk=integration.pk).update(health=Integration.Health.UNCONFIGURED, health_detail="GitHub App credentials are not set.", last_checked_at=now)
        return None
    synced, failed = 0, 0
    try:
        with client_factory() as client:
            for data in client.repositories():
                try:
                    sync_repository(client, data, now)
                    synced += 1
                except github.GitHubError as exc:
                    failed += 1
                    log(integration, f"sync {data.get('full_name', '')}", ok=False, detail=str(exc))
            integration.rate_limit_remaining = client.rate_remaining
            integration.rate_limit_reset_at = client.rate_reset
    except github.GitHubError as exc:
        integration.health, integration.health_detail, integration.last_checked_at = Integration.Health.DOWN, str(exc)[:300], now
        integration.save()
        log(integration, "sync", ok=False, detail=str(exc))
        return 0
    integration.health = Integration.Health.DEGRADED if failed else Integration.Health.OK
    integration.health_detail = f"{synced} repositories synced, {failed} failed."
    integration.last_checked_at = now
    integration.save()
    log(integration, "sync", ok=not failed, detail=integration.health_detail)
    from security.services import sync_from_github

    sync_from_github()
    return synced
