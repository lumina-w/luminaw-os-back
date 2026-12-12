from collections import defaultdict
from datetime import timedelta

from django.db import transaction
from django.db.models import Max
from django.utils import timezone

from hub import github
from hub.models import Dependency, Repository
from infra.alerts import owner_user, raise_alert, resolve_alert
from infra.checks import behind
from infra.models import Alert, DesignSystem
from work.engine import TaskStateError, spawn
from work.models import Department, Priority

from engineering.models import ArchitectureProposal, Deployment, Release, StandardsResult, StandardsRule, TechDebt, TestSnapshot

IMPACT_PRIORITY = {TechDebt.Impact.HIGH: Priority.HIGH, TechDebt.Impact.MEDIUM: Priority.MEDIUM, TechDebt.Impact.LOW: Priority.LOW}


def evaluate(rule, repo, files, client, reference_cache):
    """(passed, detail) for one rule on one repository."""
    if rule.kind == StandardsRule.Kind.FILE:
        return (rule.path in files, "" if rule.path in files else f"{rule.path} is missing.")
    if rule.kind == StandardsRule.Kind.SAME_AS:
        if rule.path not in files:
            return False, f"{rule.path} is missing."
        key = (rule.reference_repository, rule.path)
        if key not in reference_cache:
            found = client.file_text(rule.reference_repository, rule.path)
            reference_cache[key] = found[1] if found else None
        if reference_cache[key] is None:
            return False, f"The reference copy in {rule.reference_repository} is missing."
        found = client.file_text(repo.full_name, rule.path, ref=repo.default_branch)
        same = bool(found) and found[1] == reference_cache[key]
        return same, "" if same else f"{rule.path} differs from {rule.reference_repository}."
    dependency = Dependency.objects.filter(repository=repo, name=rule.package).first()
    if dependency is None:
        return False, f"Does not use {rule.package}."
    system = DesignSystem.objects.filter(package=rule.package).first()
    latest = system.latest_version if system else ""
    if latest and behind(dependency.version, latest):
        return False, f"{rule.package} {dependency.version}, latest {latest}."
    return True, ""


def check_standards(now=None, client_factory=github.GitHubClient):
    """Evaluate every active rule on every repository. A rule that stops passing raises a drift alert."""
    now = now or timezone.now()
    rules = list(StandardsRule.objects.filter(active=True))
    if not rules or not github.configured():
        return 0
    checked, reference_cache = 0, {}
    with client_factory() as client:
        for repo in Repository.objects.filter(archived=False):
            applicable = [rule for rule in rules if rule.applies_to(repo)]
            if not applicable:
                continue
            try:
                files = set(client.tree(repo.full_name, repo.default_branch))
            except github.GitHubError:
                continue
            for rule in applicable:
                try:
                    passed, detail = evaluate(rule, repo, files, client, reference_cache)
                except github.GitHubError:
                    continue
                StandardsResult.objects.update_or_create(repository=repo, rule=rule, defaults={"passed": passed, "detail": detail[:300], "checked_at": now})
                key = f"standards:{repo.pk}:{rule.pk}"
                if passed:
                    resolve_alert(key)
                else:
                    raise_alert(key, Alert.Kind.STANDARDS, f"{repo.full_name} drifts from {rule.name}", detail=detail, product=repo.product_id)
                checked += 1
    return checked


def plan_debt(item, user):
    """Turn a debt item into an engineering task."""
    if item.task_id or item.status in (TechDebt.Status.RESOLVED, TechDebt.Status.WONT_FIX):
        raise TaskStateError("This debt item is already planned or closed.")
    with transaction.atomic():
        item.task = spawn(
            title=f"Tech debt: {item.title}"[:200], description=item.description, department=Department.ENGINEERING,
            product_id=item.product_id, priority=IMPACT_PRIORITY[item.impact], created_by=user, assignee=owner_user(),
        )
        item.status = TechDebt.Status.PLANNED
        item.save(update_fields=["task", "status"])
    return item


def close_debt(item, status):
    item.status = status
    item.resolved_at = timezone.now()
    item.save(update_fields=["status", "resolved_at"])
    return item


def decide_proposal(proposal, user, accept):
    if proposal.status != ArchitectureProposal.Status.DRAFT:
        raise TaskStateError("Only a draft proposal can be decided.")
    with transaction.atomic():
        proposal.status = ArchitectureProposal.Status.ACCEPTED if accept else ArchitectureProposal.Status.REJECTED
        if accept:
            last = ArchitectureProposal.objects.select_for_update().aggregate(top=Max("adr_number"))["top"] or 0
            proposal.adr_number = last + 1
        proposal.decided_by, proposal.decided_at = user, timezone.now()
        proposal.save(update_fields=["status", "adr_number", "decided_by", "decided_at"])
    return proposal


def overview(days=14):
    """Per repository: latest release, last deployment per environment, test trend, standards and open debt."""
    since = timezone.localdate() - timedelta(days=days)
    snapshots = defaultdict(list)
    for snap in TestSnapshot.objects.filter(taken_on__gte=since).order_by("taken_on"):
        snapshots[snap.repository_id].append({"date": snap.taken_on.isoformat(), "passed": snap.passed, "failed": snap.failed, "failing": snap.failing})
    deployments = defaultdict(dict)
    for deployment in Deployment.objects.order_by("created_at"):
        deployments[deployment.repository_id][deployment.environment] = {"status": deployment.status, "ref": deployment.ref, "at": deployment.created_at.isoformat(), "url": deployment.url}
    releases = {}
    for release in Release.objects.filter(prerelease=False).order_by("published_at"):
        releases[release.repository_id] = {"tag": release.tag, "at": release.published_at.isoformat(), "url": release.url}
    standards = defaultdict(lambda: {"passed": 0, "failed": 0})
    for result in StandardsResult.objects.filter(rule__active=True):
        standards[result.repository_id]["passed" if result.passed else "failed"] += 1
    debt = defaultdict(int)
    for item in TechDebt.objects.filter(status__in=[TechDebt.Status.OPEN, TechDebt.Status.PLANNED], repository__isnull=False):
        debt[item.repository_id] += 1
    return [
        {
            "id": repo.pk, "repository": repo.full_name, "url": repo.html_url, "product": repo.product.name if repo.product_id else None,
            "ci_status": repo.ci_status, "latest_release": releases.get(repo.pk), "environments": deployments.get(repo.pk, {}),
            "tests": snapshots.get(repo.pk, []), "standards": standards[repo.pk], "open_debt": debt[repo.pk],
        }
        for repo in Repository.objects.filter(archived=False).select_related("product")
    ]
