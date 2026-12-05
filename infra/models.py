from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone

from hub.models import validate_credential_ref


class Environment(models.TextChoices):
    PRODUCTION = "production", "Production"
    STAGING = "staging", "Staging"
    DEVELOPMENT = "development", "Development"
    SHARED = "shared", "Shared"


class Resource(models.Model):
    """Where a product runs: a server, service, domain, database or backup, with its live status."""

    class Kind(models.TextChoices):
        SERVER = "server", "Server"
        SERVICE = "service", "Service"
        DEPLOYMENT = "deployment", "Deployment"
        DOMAIN = "domain", "Domain"
        DNS = "dns", "DNS zone"
        DATABASE = "database", "Database"
        BACKUP = "backup", "Backup"
        OTHER = "other", "Other"

    class Provider(models.TextChoices):
        VERCEL = "vercel", "Vercel"
        CLOUDFLARE = "cloudflare", "Cloudflare"
        HOSTINGER = "hostinger", "Hostinger"
        GITHUB = "github", "GitHub"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        UNKNOWN = "unknown", "Unknown"
        UP = "up", "Up"
        DEGRADED = "degraded", "Degraded"
        DOWN = "down", "Down"

    product = models.ForeignKey("os_ui.Product", on_delete=models.CASCADE, null=True, blank=True, related_name="resources")
    environment = models.CharField(max_length=12, choices=Environment.choices, default=Environment.PRODUCTION)
    kind = models.CharField(max_length=12, choices=Kind.choices)
    provider = models.CharField(max_length=12, choices=Provider.choices, default=Provider.OTHER)
    name = models.CharField(max_length=160)
    url = models.URLField(max_length=300, blank=True, help_text="Checked for uptime and its TLS certificate when monitored.")
    identifier = models.CharField(max_length=120, blank=True, help_text="Provider id: Vercel project, Cloudflare zone or Hostinger VM.")
    catalog_key = models.CharField(max_length=80, blank=True, db_index=True, editable=False, help_text="Surface code when the product's technical profile created it; synced, not edited here.")
    monitored = models.BooleanField(default=True)
    notes = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.UNKNOWN)
    status_detail = models.CharField(max_length=300, blank=True)
    response_ms = models.PositiveIntegerField(null=True, blank=True)
    checked_at = models.DateTimeField(null=True, blank=True)
    certificate_expires_at = models.DateTimeField(null=True, blank=True)
    domain_expires_at = models.DateTimeField(null=True, blank=True)
    backup_every_hours = models.PositiveIntegerField(null=True, blank=True, help_text="Backups: the expected interval between runs.")
    last_backup_at = models.DateTimeField(null=True, blank=True)
    restore_drill_every_days = models.PositiveIntegerField(null=True, blank=True, help_text="Backups: how often a restore is rehearsed.")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["product__name", "environment", "kind", "name"]

    def __str__(self):
        return self.name


class Alert(models.Model):
    """An operations alert. Opening one raises a task; it resolves itself when the condition clears."""

    class Kind(models.TextChoices):
        DOWNTIME = "downtime", "Downtime"
        CERTIFICATE = "certificate", "Certificate expiring"
        DOMAIN = "domain", "Domain expiring"
        CREDENTIAL = "credential", "Credential rotation due"
        RENEWAL = "renewal", "Subscription renewal"
        DESIGN = "design", "Design system behind"
        DEPLOYMENT = "deployment", "Deployment failed"
        SECURITY = "security", "Security alert"
        STANDARDS = "standards", "Standards drift"
        BACKUP = "backup", "Backup or restore drill overdue"
        VULNERABILITY = "vulnerability", "Vulnerability past its deadline"
        COMPLIANCE = "compliance", "Compliance review due"
        CONSUMPTION = "consumption", "Integration near its limit"
        AUTONOMY = "autonomy", "Agent autonomy lowered"
        AI_BUDGET = "ai_budget", "AI spend near its budget"

    class Severity(models.TextChoices):
        CRITICAL = "critical", "Critical"
        HIGH = "high", "High"
        MEDIUM = "medium", "Medium"
        LOW = "low", "Low"

    key = models.CharField(max_length=200, help_text="Identifies the condition, so it opens once.")
    kind = models.CharField(max_length=14, choices=Kind.choices)
    severity = models.CharField(max_length=10, choices=Severity.choices, default=Severity.MEDIUM)
    title = models.CharField(max_length=200)
    detail = models.CharField(max_length=500, blank=True)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="ops_alerts")
    resource = models.ForeignKey(Resource, on_delete=models.SET_NULL, null=True, blank=True, related_name="alerts")
    task = models.ForeignKey("work.Task", on_delete=models.SET_NULL, null=True, blank=True, related_name="ops_alerts")
    opened_at = models.DateTimeField(default=timezone.now)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["resolved_at", "-opened_at"]
        constraints = [models.UniqueConstraint(fields=["key"], condition=models.Q(resolved_at=None), name="infra_alert_open_key")]

    def __str__(self):
        return self.title


class ChecklistItem(models.Model):
    """One point of a product's minimum security checklist (keys in infra.posture.CHECKLIST)."""

    class Status(models.TextChoices):
        UNKNOWN = "unknown", "Not checked"
        PASS = "pass", "Pass"
        FAIL = "fail", "Fail"

    product = models.ForeignKey("os_ui.Product", on_delete=models.CASCADE, related_name="checklist")
    key = models.CharField(max_length=40)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.UNKNOWN)
    evidence_url = models.URLField(max_length=300, blank=True)
    notes = models.TextField(blank=True)
    checked_at = models.DateTimeField(null=True, blank=True)
    checked_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        ordering = ["product__name", "key"]
        constraints = [models.UniqueConstraint(fields=["product", "key"], name="infra_checklist_unique")]


class Incident(models.Model):
    class Severity(models.TextChoices):
        SEV1 = "sev1", "SEV1"
        SEV2 = "sev2", "SEV2"
        SEV3 = "sev3", "SEV3"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        MITIGATED = "mitigated", "Mitigated"
        RESOLVED = "resolved", "Resolved"

    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="incidents")
    title = models.CharField(max_length=200)
    severity = models.CharField(max_length=4, choices=Severity.choices, default=Severity.SEV3)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)
    summary = models.TextField(blank=True)
    responsible = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    impact = models.TextField(blank=True, help_text="Postmortem: who and what was affected, and for how long.")
    root_cause = models.TextField(blank=True, help_text="Postmortem: why it happened.")
    follow_up = models.TextField(blank=True, help_text="Postmortem: actions so it does not happen again.")
    postmortem_url = models.URLField(max_length=300, blank=True)
    started_at = models.DateTimeField(default=timezone.now)
    mitigated_at = models.DateTimeField(null=True, blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")

    class Meta:
        ordering = ["-started_at"]


class IncidentEvent(models.Model):
    """The incident timeline: status changes are recorded on their own; people add notes and actions."""

    class Kind(models.TextChoices):
        STATUS = "status", "Status change"
        NOTE = "note", "Note"
        ACTION = "action", "Action taken"

    incident = models.ForeignKey(Incident, on_delete=models.CASCADE, related_name="events")
    at = models.DateTimeField(default=timezone.now)
    kind = models.CharField(max_length=6, choices=Kind.choices, default=Kind.NOTE)
    text = models.TextField()
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        ordering = ["at", "pk"]


class Credential(models.Model):
    """A credential reference with its owner, scope and rotation date. Never the value (principle 4)."""

    name = models.CharField(max_length=120, unique=True)
    location = models.CharField(max_length=130, validators=[validate_credential_ref], help_text="env:NAME or vault:item.")
    scope = models.CharField(max_length=200, blank=True)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="credentials")
    rotated_at = models.DateField(null=True, blank=True)
    rotate_every_days = models.PositiveIntegerField(default=180)

    class Meta:
        ordering = ["name"]

    @property
    def rotation_due(self):
        return self.rotated_at + timedelta(days=self.rotate_every_days) if self.rotated_at else None


class DesignSystem(models.Model):
    """A design system or standards package and its latest release; consumers come from package.json."""

    class Kind(models.TextChoices):
        DESIGN = "design", "Design system"
        STANDARDS = "standards", "Engineering standards"

    name = models.CharField(max_length=120, unique=True)
    kind = models.CharField(max_length=10, choices=Kind.choices, default=Kind.DESIGN)
    package = models.CharField(max_length=214, unique=True, help_text="npm package name, for example @lumina-w/w-ui.")
    repository = models.CharField(max_length=140, blank=True, help_text="owner/name whose releases are its versions.")
    docs_url = models.URLField(max_length=300, blank=True)
    latest_version = models.CharField(max_length=60, blank=True)
    released_at = models.DateTimeField(null=True, blank=True)
    checked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["kind", "name"]

    def __str__(self):
        return self.name


class Subscription(models.Model):
    """A provider subscription with its cost and renewal date (Finance, costs)."""

    class Period(models.TextChoices):
        MONTHLY = "monthly", "Monthly"
        YEARLY = "yearly", "Yearly"
        USAGE = "usage", "Usage-based"

    provider = models.CharField(max_length=120)
    service = models.CharField(max_length=160)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="subscriptions")
    category = models.CharField(max_length=40, default="infrastructure")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=3, default="USD")
    period = models.CharField(max_length=8, choices=Period.choices, default=Period.MONTHLY)
    renewal_date = models.DateField(null=True, blank=True)
    active = models.BooleanField(default=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["provider", "service"]

    @property
    def monthly_amount(self):
        return self.amount / 12 if self.period == self.Period.YEARLY else self.amount


class ResourceCheck(models.Model):
    """One uptime check, kept 90 days for availability and response time."""

    resource = models.ForeignKey(Resource, on_delete=models.CASCADE, related_name="checks")
    checked_at = models.DateTimeField(db_index=True)
    status = models.CharField(max_length=10, choices=Resource.Status.choices)
    response_ms = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        ordering = ["-checked_at"]


class RestoreDrill(models.Model):
    """A rehearsed restore of a backup: proof the backup can actually be used."""

    class Outcome(models.TextChoices):
        PASSED = "passed", "Restored"
        FAILED = "failed", "Failed"

    resource = models.ForeignKey(Resource, on_delete=models.CASCADE, related_name="restore_drills")
    performed_at = models.DateTimeField(default=timezone.now)
    outcome = models.CharField(max_length=6, choices=Outcome.choices)
    duration_minutes = models.PositiveIntegerField(null=True, blank=True)
    evidence_url = models.URLField(max_length=300, blank=True)
    notes = models.TextField(blank=True)
    performed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")

    class Meta:
        ordering = ["-performed_at"]


class ObservabilityLink(models.Model):
    class Kind(models.TextChoices):
        LOGS = "logs", "Logs"
        METRICS = "metrics", "Metrics"
        TRACES = "traces", "Traces"
        ERRORS = "errors", "Error tracking"
        STATUS = "status", "Status page"
        DASHBOARD = "dashboard", "Dashboard"

    product = models.ForeignKey("os_ui.Product", on_delete=models.CASCADE, null=True, blank=True, related_name="observability_links")
    resource = models.ForeignKey(Resource, on_delete=models.CASCADE, null=True, blank=True, related_name="observability_links")
    kind = models.CharField(max_length=10, choices=Kind.choices)
    label = models.CharField(max_length=120)
    url = models.URLField(max_length=300)

    class Meta:
        ordering = ["product__name", "kind", "label"]

    def __str__(self):
        return self.label


class DeployWorkflow(models.Model):
    """A GitHub workflow the owner approved for deploys or rollbacks. The DevOps agent runs only these."""

    class Kind(models.TextChoices):
        DEPLOY = "deploy", "Deploy"
        ROLLBACK = "rollback", "Rollback"

    repository = models.ForeignKey("hub.Repository", on_delete=models.CASCADE, related_name="deploy_workflows")
    name = models.CharField(max_length=120)
    workflow_file = models.CharField(max_length=120, help_text="File under .github/workflows, for example cd.yml.")
    kind = models.CharField(max_length=8, choices=Kind.choices, default=Kind.DEPLOY)
    environment = models.CharField(max_length=12, choices=Environment.choices)
    default_ref = models.CharField(max_length=100, blank=True, help_text="Branch or tag used when a request names none.")
    inputs = models.JSONField(default=dict, blank=True, help_text="workflow_dispatch inputs sent on every run.")
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["repository__full_name", "environment", "kind"]
        constraints = [models.UniqueConstraint(fields=["repository", "workflow_file", "environment", "kind"], name="infra_deploy_workflow_unique")]

    def __str__(self):
        return self.name


class DeployRequest(models.Model):
    """A request to run an approved workflow. Production always waits for the owner's specific approval."""

    class Status(models.TextChoices):
        PENDING = "pending", "Waiting for approval"
        APPROVED = "approved", "Approved"
        DISPATCHED = "dispatched", "Dispatched"
        REJECTED = "rejected", "Rejected"
        FAILED = "failed", "Failed"

    workflow = models.ForeignKey(DeployWorkflow, on_delete=models.PROTECT, related_name="requests")
    ref = models.CharField(max_length=100)
    reason = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    approved_at = models.DateTimeField(null=True, blank=True)
    task = models.ForeignKey("work.Task", on_delete=models.SET_NULL, null=True, blank=True, related_name="deploy_requests")
    dispatched_at = models.DateTimeField(null=True, blank=True)
    error = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
