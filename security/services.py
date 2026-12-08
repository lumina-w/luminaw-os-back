from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Max
from django.utils import timezone

from governance.access import access_for
from governance.models import Agent
from hub import github
from hub.models import Dependency, Integration, SecurityAlert
from infra.alerts import owner_user, raise_alert, resolve_alert
from infra.checks import behind
from infra.models import Alert
from work.engine import TaskStateError, spawn
from work.models import Department, Priority

from security.models import AccessReview, AccessReviewItem, DependencyRule, LegalNotice, SecretRotation, SecurityAudit, SecurityPolicy, Vulnerability

PRIORITY = {"critical": Priority.CRITICAL, "high": Priority.HIGH, "medium": Priority.MEDIUM, "low": Priority.LOW}


def _severity(value):
    return value if value in ("critical", "high", "medium", "low") else "medium"


# Vulnerabilities


def open_vulnerability(user=None, **fields):
    policy = SecurityPolicy.current()
    opened = fields.pop("opened_at", None) or timezone.now()
    fields["severity"] = _severity(fields.get("severity"))
    return Vulnerability.objects.create(opened_at=opened, due_on=policy.deadline(fields["severity"], opened), owner=fields.pop("owner", None) or owner_user(), **fields)


def sync_from_github():
    """A new GitHub security alert opens a vulnerability; an alert GitHub closed marks it fixed."""
    opened = 0
    for alert in SecurityAlert.objects.filter(vulnerability__isnull=True).select_related("repository"):
        open_vulnerability(
            source=Vulnerability.Source.GITHUB, hub_alert=alert, repository=alert.repository, product_id=alert.repository.product_id,
            title=alert.summary, url=alert.url, severity=alert.severity, opened_at=alert.opened_at,
        )
        opened += 1
    now = timezone.now()
    for item in Vulnerability.objects.filter(source=Vulnerability.Source.GITHUB, hub_alert__isnull=True).exclude(status__in=Vulnerability.CLOSED):
        _close(item, Vulnerability.Status.FIXED, "Closed on GitHub.", now)
    return opened


def _close(item, status, resolution, now=None):
    item.status, item.resolution, item.closed_at = status, resolution, now or timezone.now()
    item.save(update_fields=["status", "resolution", "closed_at"])
    resolve_alert(f"vulnerability:{item.pk}")
    return item


def start_fix(item, user):
    if item.status != Vulnerability.Status.OPEN:
        raise TaskStateError("Only an open vulnerability can be started.")
    with transaction.atomic():
        item.task = spawn(
            title=f"Fix: {item.title}"[:200], description=f"{item.detail}\n{item.url}".strip(), department=Department.ENGINEERING,
            product_id=item.product_id, priority=PRIORITY[item.severity], due_date=item.due_on, created_by=user, assignee=item.owner or owner_user(),
        )
        item.status = Vulnerability.Status.IN_PROGRESS
        item.save(update_fields=["task", "status"])
    return item


def close(item, status, resolution):
    if item.status in Vulnerability.CLOSED:
        raise TaskStateError("This vulnerability is already closed.")
    if status in (Vulnerability.Status.ACCEPTED, Vulnerability.Status.FALSE_POSITIVE) and not resolution.strip():
        raise TaskStateError("Explain why the risk is accepted or the finding is a false positive.")
    return _close(item, status, resolution)


def check_deadlines(today=None):
    today = today or timezone.localdate()
    for item in Vulnerability.objects.exclude(status__in=Vulnerability.CLOSED).filter(due_on__lt=today):
        raise_alert(f"vulnerability:{item.pk}", Alert.Kind.VULNERABILITY, f"Past its deadline: {item.title}"[:200], severity=item.severity, detail=f"Due {item.due_on.isoformat()}.", product=item.product_id)


# Audits


def appsec_agent():
    return Agent.objects.filter(capability=Agent.Capability.APPSEC, runtime=Agent.Runtime.GITHUB).exclude(github_label="").first()


def request_audit(audit, user, client_factory=None):
    """A task for the audit; a SAST or DAST with a repository also goes to the AppSec agent as a labelled issue."""
    agent = appsec_agent() if audit.kind != SecurityAudit.Kind.REVIEW else None
    repo = audit.repository.full_name if audit.repository_id else (agent.github_repository if agent else "")
    with transaction.atomic():
        audit.task = spawn(
            title=f"{audit.get_kind_display()} audit: {audit.repository or audit.target_url or audit.product or 'Lúmina W'}"[:200],
            description=audit.scope, department=Department.ENGINEERING, product_id=audit.product_id, priority=Priority.HIGH,
            created_by=user, assignee=agent.user if agent else owner_user(),
        )
        audit.save(update_fields=["task"])
    if agent is None or not repo:
        return audit
    blocked = agent.dispatch_block()
    if blocked:
        raise TaskStateError(blocked)
    body = f"{audit.get_kind_display()} requested from Lúmina OS (audit {audit.pk}).\n\n" + (f"Target: {audit.target_url}\n\n" if audit.target_url else "") + audit.scope
    with (client_factory or github.GitHubClient)() as client:
        client.ensure_label(repo, agent.github_label)
        issue = client.create_issue(repo, audit.task.title, body, [agent.github_label])
    audit.issue_url = issue["html_url"]
    audit.save(update_fields=["issue_url"])
    return audit


def complete_audit(audit, summary, report_url=""):
    if audit.status != SecurityAudit.Status.REQUESTED:
        raise TaskStateError("Only a requested audit can be completed or cancelled.")
    audit.status, audit.summary, audit.report_url, audit.completed_at = SecurityAudit.Status.COMPLETED, summary, report_url, timezone.now()
    audit.save(update_fields=["status", "summary", "report_url", "completed_at"])
    return audit


def cancel_audit(audit):
    if audit.status != SecurityAudit.Status.REQUESTED:
        raise TaskStateError("Only a requested audit can be completed or cancelled.")
    audit.status = SecurityAudit.Status.CANCELLED
    audit.save(update_fields=["status"])
    return audit


# Dependency policy


def policy_violations():
    rows = []
    for rule in DependencyRule.objects.filter(active=True):
        for dependency in Dependency.objects.filter(name=rule.package, repository__archived=False).select_related("repository"):
            if rule.kind == DependencyRule.Kind.BANNED or behind(dependency.version, rule.minimum_version):
                rows.append({"rule": rule.pk, "package": rule.package, "kind": rule.kind, "minimum_version": rule.minimum_version, "reason": rule.reason, "repository": dependency.repository.full_name, "repository_id": dependency.repository_id, "version": dependency.version})
    return rows


def check_dependency_policy():
    found = set()
    for row in policy_violations():
        key = f"dependency-policy:{row['rule']}:{row['repository_id']}"
        found.add(key)
        detail = f"{row['repository']} uses {row['package']} {row['version']}" + (f", minimum {row['minimum_version']}." if row["kind"] == "minimum" else ", which is banned.")
        raise_alert(key, Alert.Kind.SECURITY, f"Dependency policy: {row['package']} in {row['repository']}", severity="high", detail=detail + (f" {row['reason']}" if row["reason"] else ""))
    for alert in Alert.objects.filter(key__startswith="dependency-policy:", resolved_at=None):
        if alert.key not in found:
            resolve_alert(alert.key)


# Access reviews


def _people():
    User = get_user_model()
    for user in User.objects.filter(is_active=True, os_agent__isnull=True).select_related("os_membership").prefetch_related("groups", "os_membership__products"):
        access = access_for(user)
        if access is None or access.is_owner:
            continue
        membership = getattr(user, "os_membership", None)
        products = ", ".join(product.name for product in membership.products.all()) if membership else ""
        sections = ", ".join(membership.sections) if membership else ""
        yield user.pk, user.get_full_name() or user.username, f"{access.role.label}; products: {products or '-'}; sections: {sections or '-'}", user.last_login


def start_review(user):
    if AccessReview.objects.filter(status=AccessReview.Status.OPEN).exists():
        raise TaskStateError("An access review is already open.")
    with transaction.atomic():
        review = AccessReview.objects.create(started_by=user)
        items = [AccessReviewItem(review=review, subject=AccessReviewItem.Subject.PERSON, subject_id=pk, label=label[:200], access=access[:500], last_seen_at=seen) for pk, label, access, seen in _people()]
        for agent in Agent.objects.filter(user__is_active=True).select_related("user"):
            access = f"{agent.get_runtime_display()}; capability: {agent.capability or '-'}; autonomy {agent.autonomy_level}" + ("; paused" if agent.paused else "")
            items.append(AccessReviewItem(review=review, subject=AccessReviewItem.Subject.AGENT, subject_id=agent.pk, label=agent.name, access=access[:500], last_seen_at=agent.user.last_login))
        for integration in Integration.objects.filter(enabled=True):
            access = f"{integration.get_kind_display()}; scopes: {', '.join(map(str, integration.scopes)) or '-'}"
            items.append(AccessReviewItem(review=review, subject=AccessReviewItem.Subject.INTEGRATION, subject_id=integration.pk, label=integration.name, access=access[:500], last_seen_at=integration.last_checked_at))
        AccessReviewItem.objects.bulk_create(items)
    resolve_alert("access-review")
    return review


def decide_item(item, decision, note=""):
    if item.review.status != AccessReview.Status.OPEN:
        raise TaskStateError("This access review is already completed.")
    item.decision, item.note = decision, note[:300]
    item.save(update_fields=["decision", "note"])
    return item


def complete_review(review):
    """Apply every revoke: a person is deactivated, an agent paused, an integration disabled."""
    if review.status != AccessReview.Status.OPEN:
        raise TaskStateError("This access review is already completed.")
    if review.items.filter(decision=AccessReviewItem.Decision.PENDING).exists():
        raise TaskStateError("Decide every entry before completing the review.")
    User = get_user_model()
    now = timezone.now()
    with transaction.atomic():
        for item in review.items.filter(decision=AccessReviewItem.Decision.REVOKE):
            if item.subject == AccessReviewItem.Subject.PERSON:
                User.objects.filter(pk=item.subject_id).update(is_active=False)
            elif item.subject == AccessReviewItem.Subject.AGENT:
                Agent.objects.filter(pk=item.subject_id).update(paused=True, paused_at=now)
            else:
                Integration.objects.filter(pk=item.subject_id).update(enabled=False)
        review.status, review.completed_at = AccessReview.Status.COMPLETED, now
        review.save(update_fields=["status", "completed_at"])
    return review


def check_access_review(now=None):
    now = now or timezone.now()
    policy = SecurityPolicy.current()
    last = AccessReview.objects.filter(status=AccessReview.Status.COMPLETED).aggregate(at=Max("completed_at"))["at"]
    if AccessReview.objects.filter(status=AccessReview.Status.OPEN).exists():
        return
    if last is None or (now - last).days >= policy.access_review_every_days:
        raise_alert("access-review", Alert.Kind.COMPLIANCE, "Access review due", detail=f"Review people, agents and integrations every {policy.access_review_every_days} days.")


# Secret rotation


def start_rotation(credential, user):
    if SecretRotation.objects.filter(credential=credential, status=SecretRotation.Status.OPEN).exists():
        raise TaskStateError("This credential already has a rotation in progress.")
    with transaction.atomic():
        rotation = SecretRotation.objects.create(credential=credential, requested_by=user)
        rotation.task = spawn(
            title=f"Rotate {credential.name}"[:200], department=Department.OPERATIONS, product_id=credential.product_id, priority=Priority.HIGH,
            description=f"Replace the secret stored at {credential.location} and revoke the old one. Never paste the value in Lúmina OS.",
            created_by=user, assignee=credential.owner or owner_user(),
        )
        rotation.save(update_fields=["task"])
    return rotation


def complete_rotation(rotation, user, note=""):
    if rotation.status != SecretRotation.Status.OPEN:
        raise TaskStateError("This rotation is already done.")
    today = timezone.localdate()
    with transaction.atomic():
        rotation.status, rotation.completed_by, rotation.completed_at, rotation.note = SecretRotation.Status.DONE, user, timezone.now(), note[:300]
        rotation.save(update_fields=["status", "completed_by", "completed_at", "note"])
        rotation.credential.rotated_at = today
        rotation.credential.save(update_fields=["rotated_at"])
        if rotation.task_id and rotation.task.status not in ("done", "cancelled", "failed"):
            rotation.task.status, rotation.task.completed_at, rotation.task.completed_by = "done", rotation.completed_at, user
            rotation.task.save(update_fields=["status", "completed_at", "completed_by", "updated_at"])
    resolve_alert(f"credential:{rotation.credential_id}")
    return rotation


# Compliance


def check_legal_notices(today=None):
    today = today or timezone.localdate()
    for notice in LegalNotice.objects.all():
        key, due = f"legal-notice:{notice.pk}", notice.review_due
        if due is not None and due <= today:
            raise_alert(key, Alert.Kind.COMPLIANCE, f"Review {notice.title}", detail=f"Last reviewed {(notice.reviewed_on or notice.published_on).isoformat()}.", product=notice.product_id)
        else:
            resolve_alert(key)


def run_daily(now=None):
    now = now or timezone.now()
    sync_from_github()
    check_deadlines(timezone.localdate(now))
    check_dependency_policy()
    check_access_review(now)
    check_legal_notices(timezone.localdate(now))
