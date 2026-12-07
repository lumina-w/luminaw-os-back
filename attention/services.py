"""Builds the attention inbox: GitHub work waiting on the owner, failures, alerts, approvals and a person's own tasks.

Every item comes from data other modules already store (the GitHub snapshot, engineering history, infra, governance and
work), so the inbox is never stale beyond the refresh of its sources. Each item carries machine codes for its reasons
so the front localizes them.
"""

from dataclasses import asdict, dataclass, field
from datetime import timedelta

from django.utils import timezone

from engineering.models import Deployment
from governance.access import access_for
from governance.models import Approval
from governance.roles import OSRole, Section
from hub.models import Issue, PullRequest, Repository, SecurityAlert
from infra.models import Alert, Incident
from work.models import Task

from attention.models import Snooze

SEVERITIES = ("critical", "high", "medium", "low")
RANK = {severity: rank for rank, severity in enumerate(SEVERITIES)}
AREAS = ("engineering", "security", "operations", "approvals", "work")
DEPENDENCY_BOTS = {"renovate[bot]", "dependabot[bot]", "app/renovate", "app/dependabot"}
FAILED_CHECKS = {"FAILURE", "ERROR"}
STALE_AFTER = timedelta(days=3)
DEPLOY_WINDOW = timedelta(days=7)
PRODUCTION = {"production", "prod"}
ISSUE_LABELS = (
    ("priority:critical", "critical", "priority_critical"),
    ("priority:high", "high", "priority_high"),
    ("security", "high", "security_issue"),
    ("bug", "medium", "bug"),
)
INCIDENT_SEVERITY = {Incident.Severity.SEV1: "critical", Incident.Severity.SEV2: "high", Incident.Severity.SEV3: "medium"}


@dataclass
class Item:
    key: str
    area: str
    kind: str
    severity: str
    action: str
    title: str
    url: str
    since: object
    product_id: int | None = None
    product_name: str = ""
    repository: str = ""
    number: int | None = None
    reasons: list = field(default_factory=list)
    snoozed_until: object = None


def _reason(severity, action, code, **params):
    return {"severity": severity, "action": action, "code": code, "params": params}


def _product(obj):
    product = getattr(obj, "product", None)
    return (product.pk, product.name) if product else (None, "")


def _strongest(reasons):
    """Reasons are listed by priority; the first one of the highest severity leads the item."""
    return min(reasons, key=lambda reason: RANK[reason["severity"]])


def pull_request_reasons(pr, now):
    if pr.base == "main" and pr.head == "stg":
        promotion = [_reason("high", "merge", "promotion_to_main")]
    elif pr.base == "stg" and pr.head == "dev":
        promotion = [_reason("medium", "merge", "promotion_to_stg")]
    else:
        promotion = []
    reasons = list(promotion)
    if pr.draft:
        reasons.append(_reason("low", "review", "draft"))
    else:
        if pr.review_decision == "REVIEW_REQUIRED":
            reasons.append(_reason("high", "approve", "review_required"))
        if pr.requested_reviewers:
            reasons.append(_reason("high", "review", "review_requested", reviewers=list(pr.requested_reviewers)))
        if pr.review_decision == "CHANGES_REQUESTED":
            reasons.append(_reason("medium", "fix", "changes_requested"))
        if pr.merge_state == "BEHIND":
            reasons.append(_reason("medium", "update", "behind"))
        if pr.author in DEPENDENCY_BOTS and not pr.auto_merge:
            reasons.append(_reason("medium", "review", "dependency_update"))
    if pr.checks_state in FAILED_CHECKS:
        reasons.append(_reason("high", "fix", "checks_failing"))
    if pr.merge_state == "DIRTY":
        reasons.append(_reason("high", "fix", "conflict"))
    if not reasons and now - pr.updated_at > STALE_AFTER:
        reasons.append(_reason("low", "review", "stale", days=(now - pr.updated_at).days))
    return reasons


def _pull_requests(now):
    for pr in PullRequest.objects.select_related("repository__product").filter(repository__archived=False):
        reasons = pull_request_reasons(pr, now)
        if not reasons:
            continue
        lead = _strongest(reasons)
        product_id, product_name = _product(pr.repository)
        yield Item(
            key=f"pr:{pr.repository.full_name}#{pr.number}:{lead['code']}",
            area="engineering",
            kind="pull_request",
            severity=lead["severity"],
            action=lead["action"],
            title=pr.title,
            url=pr.url,
            since=pr.opened_at,
            product_id=product_id,
            product_name=product_name,
            repository=pr.repository.full_name,
            number=pr.number,
            reasons=reasons,
        )


def issue_reasons(issue):
    labels = {label.lower() for label in issue.labels}
    return [_reason(severity, "fix", code) for label, severity, code in ISSUE_LABELS if label in labels]


def _issues():
    for issue in Issue.objects.select_related("repository__product").filter(repository__archived=False):
        reasons = issue_reasons(issue)
        if not reasons:
            continue
        lead = _strongest(reasons)
        product_id, product_name = _product(issue.repository)
        yield Item(
            key=f"issue:{issue.repository.full_name}#{issue.number}",
            area="security" if lead["code"] == "security_issue" else "engineering",
            kind="issue",
            severity=lead["severity"],
            action="fix",
            title=issue.title,
            url=issue.url,
            since=issue.opened_at,
            product_id=product_id,
            product_name=product_name,
            repository=issue.repository.full_name,
            number=issue.number,
            reasons=reasons,
        )


def _ci_failures(now):
    for repo in Repository.objects.select_related("product").filter(archived=False, ci_status=Repository.CI.FAILURE):
        product_id, product_name = _product(repo)
        yield Item(
            key=f"ci:{repo.full_name}",
            area="engineering",
            kind="ci",
            severity="high",
            action="fix",
            title=repo.ci_branch or repo.default_branch,
            url=f"{repo.html_url}/actions",
            since=repo.synced_at or now,
            product_id=product_id,
            product_name=product_name,
            repository=repo.full_name,
            reasons=[_reason("high", "fix", "ci_failing", branch=repo.ci_branch or repo.default_branch)],
        )


def _failed_deployments(now):
    seen = set()
    recent = Deployment.objects.select_related("repository__product").filter(repository__archived=False, created_at__gte=now - DEPLOY_WINDOW)
    for deployment in recent.order_by("-created_at"):
        target = (deployment.repository_id, deployment.environment)
        if target in seen:
            continue
        seen.add(target)
        if deployment.status not in (Deployment.Status.FAILURE, Deployment.Status.ERROR):
            continue
        severity = "critical" if deployment.environment.lower() in PRODUCTION else "high"
        repo = deployment.repository
        product_id, product_name = _product(repo)
        yield Item(
            key=f"deploy:{repo.full_name}:{deployment.environment}:{deployment.external_id}",
            area="engineering",
            kind="deployment",
            severity=severity,
            action="fix",
            title=deployment.environment,
            url=deployment.url or f"{repo.html_url}/deployments",
            since=deployment.created_at,
            product_id=product_id,
            product_name=product_name,
            repository=repo.full_name,
            reasons=[_reason(severity, "fix", "deploy_failed", environment=deployment.environment, ref=deployment.ref)],
        )


def _security_alerts():
    groups = {}
    for alert in SecurityAlert.objects.select_related("repository__product").filter(repository__archived=False, severity__in=("critical", "high")):
        group = groups.setdefault((alert.repository, alert.severity), [])
        group.append(alert)
    for (repo, severity), alerts in groups.items():
        product_id, product_name = _product(repo)
        yield Item(
            key=f"alerts:{repo.full_name}:{severity}",
            area="security",
            kind="security_alerts",
            severity=severity,
            action="fix",
            title=alerts[0].summary if len(alerts) == 1 else "",
            url=alerts[0].url if len(alerts) == 1 else f"{repo.html_url}/security",
            since=min(alert.opened_at for alert in alerts),
            product_id=product_id,
            product_name=product_name,
            repository=repo.full_name,
            reasons=[_reason(severity, "fix", "security_alerts", count=len(alerts))],
        )


def _approvals():
    for approval in Approval.objects.select_related("product", "requested_by").filter(status=Approval.Status.PENDING):
        product_id, product_name = _product(approval)
        yield Item(
            key=f"approval:{approval.pk}",
            area="approvals",
            kind="approval",
            severity="medium",
            action="approve",
            title=approval.object_label or approval.resource,
            url="",
            since=approval.created_at,
            product_id=product_id,
            product_name=product_name,
            number=approval.pk,
            reasons=[_reason("medium", "approve", "change_request", resource=approval.resource, change=approval.action, requested_by=approval.requested_by.get_username())],
        )


def _operations():
    for alert in Alert.objects.select_related("product").filter(resolved_at=None):
        product_id, product_name = _product(alert)
        yield Item(
            key=f"alert:{alert.pk}",
            area="operations",
            kind="ops_alert",
            severity=alert.severity,
            action="fix",
            title=alert.title,
            url="",
            since=alert.opened_at,
            product_id=product_id,
            product_name=product_name,
            number=alert.pk,
            reasons=[_reason(alert.severity, "fix", f"alert_{alert.kind}")],
        )
    for incident in Incident.objects.select_related("product").exclude(status=Incident.Status.RESOLVED):
        severity = INCIDENT_SEVERITY.get(incident.severity, "medium")
        product_id, product_name = _product(incident)
        yield Item(
            key=f"incident:{incident.pk}",
            area="operations",
            kind="incident",
            severity=severity,
            action="fix",
            title=incident.title,
            url="",
            since=incident.started_at,
            product_id=product_id,
            product_name=product_name,
            number=incident.pk,
            reasons=[_reason(severity, "fix", f"incident_{incident.status}")],
        )


def _own_tasks(user, now):
    today = timezone.localdate(now)
    tasks = Task.objects.select_related("product").filter(assignee=user, status__in=(Task.Status.BLOCKED, Task.Status.TODO, Task.Status.IN_PROGRESS))
    for task in tasks:
        if task.status == Task.Status.BLOCKED:
            reason = _reason("medium", "do", "task_blocked")
        elif task.due_date and task.due_date < today:
            reason = _reason("high", "do", "task_overdue", due_date=task.due_date.isoformat())
        else:
            continue
        product_id, product_name = _product(task)
        yield Item(
            key=f"task:{task.pk}:{reason['code']}",
            area="work",
            kind="task",
            severity=reason["severity"],
            action="do",
            title=task.title,
            url="",
            since=task.created_at,
            product_id=product_id,
            product_name=product_name,
            number=task.pk,
            reasons=[reason],
        )


def visible_areas(access):
    """The owner sees every area; read-only users see what the office shows them; developers their engineering work."""
    if access.is_owner:
        return set(AREAS)
    areas = {"work"}
    if access.role == OSRole.READ_ONLY:
        areas |= {"engineering", "security", "operations"}
    elif access.role == OSRole.DEVELOPMENT and access.can_see(Section.TECHNICAL):
        areas |= {"engineering", "security"}
    return areas


def collect(user, product_id=None, area=None, include_snoozed=False, now=None):
    now = now or timezone.now()
    access = access_for(user)
    if access is None:
        return []
    areas = visible_areas(access)
    if area is not None:
        areas &= {area}
    items = []
    if areas & {"engineering", "security"}:
        # An issue labeled security comes from GitHub with the rest and lands in the security area.
        items += [*_pull_requests(now), *_issues(), *_ci_failures(now), *_failed_deployments(now), *_security_alerts()]
    if "operations" in areas:
        items += _operations()
    if "approvals" in areas:
        items += _approvals()
    if "work" in areas:
        items += _own_tasks(user, now)
    items = [item for item in items if item.area in areas]
    if access.product_ids is not None:
        items = [item for item in items if item.area == "work" or item.product_id in access.product_ids]
    if product_id is not None:
        items = [item for item in items if item.product_id == product_id]
    snoozed = dict(Snooze.objects.filter(user=user, until__gt=now).values_list("key", "until"))
    for item in items:
        item.snoozed_until = snoozed.get(item.key)
    if not include_snoozed:
        items = [item for item in items if item.snoozed_until is None]
    items.sort(key=lambda item: (RANK[item.severity], item.since))
    return items


def summary(items):
    by_product = {}
    for item in items:
        entry = by_product.setdefault(item.product_id, {"id": item.product_id, "name": item.product_name, "count": 0})
        entry["count"] += 1
    return {
        "total": len(items),
        "by_severity": {severity: sum(1 for item in items if item.severity == severity) for severity in SEVERITIES},
        "by_area": {area: sum(1 for item in items if item.area == area) for area in AREAS},
        "by_product": sorted(by_product.values(), key=lambda entry: (entry["id"] is None, -entry["count"], entry["name"])),
    }


def as_dict(item):
    return asdict(item)
