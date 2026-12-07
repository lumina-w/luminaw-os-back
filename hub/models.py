import re

from django.core.exceptions import ValidationError
from django.db import models

# A credential reference names where the secret lives; it never holds the secret.
CREDENTIAL_REF = re.compile(r"^(env|vault):[A-Za-z0-9_./ -]{1,120}$")


def validate_credential_ref(value):
    if value and not CREDENTIAL_REF.match(value):
        raise ValidationError("Use env:NAME or vault:item, never the secret itself.")


class Integration(models.Model):
    """An external provider Lúmina OS reads or acts on, with its health, rate limit and activity."""

    class Kind(models.TextChoices):
        PRODUCT = "product", "Product source"
        GITHUB = "github", "GitHub"
        VERCEL = "vercel", "Vercel"
        CLOUDFLARE = "cloudflare", "Cloudflare"
        HOSTINGER = "hostinger", "Hostinger"
        ANTHROPIC = "anthropic", "Anthropic"
        EMAIL = "email", "Email"
        OTHER = "other", "Other"

    class Health(models.TextChoices):
        UNKNOWN = "unknown", "Unknown"
        OK = "ok", "Healthy"
        DEGRADED = "degraded", "Degraded"
        DOWN = "down", "Down"
        UNCONFIGURED = "unconfigured", "Not configured"

    name = models.CharField(max_length=120, unique=True)
    kind = models.CharField(max_length=12, choices=Kind.choices)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="hub_integrations")
    product_source = models.OneToOneField(
        "integrations.ProductSource", on_delete=models.CASCADE, null=True, blank=True, related_name="hub_integration"
    )
    scopes = models.JSONField(default=list, blank=True)
    credential_ref = models.CharField(max_length=130, blank=True, validators=[validate_credential_ref])
    enabled = models.BooleanField(default=True)
    health = models.CharField(max_length=12, choices=Health.choices, default=Health.UNKNOWN)
    health_detail = models.CharField(max_length=300, blank=True)
    last_checked_at = models.DateTimeField(null=True, blank=True)
    rate_limit_remaining = models.PositiveIntegerField(null=True, blank=True)
    rate_limit_reset_at = models.DateTimeField(null=True, blank=True)
    consumption_limit = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True, help_text="Monthly allowance of the plan.")
    consumption_unit = models.CharField(max_length=30, blank=True, help_text="What the limit counts, for example USD, requests or emails.")
    consumption_used = models.DecimalField(max_digits=14, decimal_places=2, default=0, help_text="Used this month. Anthropic is counted from the agent runs.")
    consumption_updated_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["kind", "name"]

    def __str__(self):
        return self.name


class IntegrationActivity(models.Model):
    integration = models.ForeignKey(Integration, on_delete=models.CASCADE, related_name="activity")
    action = models.CharField(max_length=80)
    ok = models.BooleanField(default=True)
    detail = models.CharField(max_length=300, blank=True, help_text="Never holds tokens or payloads.")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class Repository(models.Model):
    """A GitHub repository of the installation, as last read."""

    class CI(models.TextChoices):
        SUCCESS = "success", "Passing"
        FAILURE = "failure", "Failing"
        PENDING = "pending", "Running"
        UNKNOWN = "unknown", "Unknown"

    full_name = models.CharField(max_length=140, unique=True)
    html_url = models.URLField(max_length=300)
    default_branch = models.CharField(max_length=100, default="main")
    private = models.BooleanField(default=True)
    archived = models.BooleanField(default=False)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="repositories")
    open_pr_count = models.PositiveIntegerField(default=0)
    open_issue_count = models.PositiveIntegerField(default=0)
    ci_status = models.CharField(max_length=10, choices=CI.choices, default=CI.UNKNOWN)
    ci_branch = models.CharField(max_length=100, blank=True)
    latest_release = models.CharField(max_length=100, blank=True)
    latest_release_at = models.DateTimeField(null=True, blank=True)
    synced_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["full_name"]
        verbose_name_plural = "repositories"

    def __str__(self):
        return self.full_name


class PullRequest(models.Model):
    """An open pull request; closed ones are dropped on the next sync."""

    repository = models.ForeignKey(Repository, on_delete=models.CASCADE, related_name="pull_requests")
    number = models.PositiveIntegerField()
    title = models.CharField(max_length=300)
    author = models.CharField(max_length=100, blank=True)
    url = models.URLField(max_length=300)
    draft = models.BooleanField(default=False)
    base = models.CharField(max_length=100, blank=True)
    head = models.CharField(max_length=255, blank=True)
    review_decision = models.CharField(max_length=20, blank=True, help_text="GitHub reviewDecision: APPROVED, CHANGES_REQUESTED or REVIEW_REQUIRED.")
    merge_state = models.CharField(max_length=12, blank=True, help_text="GitHub mergeStateStatus, for example CLEAN, BLOCKED, BEHIND or DIRTY.")
    checks_state = models.CharField(max_length=10, blank=True, help_text="Rollup of the head commit's checks: SUCCESS, PENDING, FAILURE or ERROR.")
    requested_reviewers = models.JSONField(default=list, blank=True)
    labels = models.JSONField(default=list, blank=True)
    auto_merge = models.BooleanField(default=False)
    opened_at = models.DateTimeField()
    updated_at = models.DateTimeField()

    class Meta:
        ordering = ["-updated_at"]
        constraints = [models.UniqueConstraint(fields=["repository", "number"], name="hub_pr_unique")]


class Issue(models.Model):
    """An open issue (not a pull request); closed ones are dropped on the next sync."""

    repository = models.ForeignKey(Repository, on_delete=models.CASCADE, related_name="issues")
    number = models.PositiveIntegerField()
    title = models.CharField(max_length=300)
    author = models.CharField(max_length=100, blank=True)
    url = models.URLField(max_length=300)
    labels = models.JSONField(default=list, blank=True)
    assignees = models.JSONField(default=list, blank=True)
    opened_at = models.DateTimeField()
    updated_at = models.DateTimeField()

    class Meta:
        ordering = ["-updated_at"]
        constraints = [models.UniqueConstraint(fields=["repository", "number"], name="hub_issue_unique")]


class SecurityAlert(models.Model):
    class Kind(models.TextChoices):
        DEPENDABOT = "dependabot", "Dependabot"
        CODE_SCANNING = "code_scanning", "Code scanning"
        SECRET_SCANNING = "secret_scanning", "Secret scanning"

    class Severity(models.TextChoices):
        CRITICAL = "critical", "Critical"
        HIGH = "high", "High"
        MEDIUM = "medium", "Medium"
        LOW = "low", "Low"
        UNKNOWN = "unknown", "Unknown"

    repository = models.ForeignKey(Repository, on_delete=models.CASCADE, related_name="alerts")
    kind = models.CharField(max_length=16, choices=Kind.choices)
    number = models.PositiveIntegerField()
    severity = models.CharField(max_length=10, choices=Severity.choices, default=Severity.UNKNOWN, db_index=True)
    summary = models.CharField(max_length=300)
    url = models.URLField(max_length=300)
    opened_at = models.DateTimeField()

    class Meta:
        ordering = ["severity", "-opened_at"]
        constraints = [models.UniqueConstraint(fields=["repository", "kind", "number"], name="hub_alert_unique")]


class Dependency(models.Model):
    """A package.json dependency of a repository."""

    repository = models.ForeignKey(Repository, on_delete=models.CASCADE, related_name="dependencies")
    name = models.CharField(max_length=214)
    version = models.CharField(max_length=100)
    dev = models.BooleanField(default=False)

    class Meta:
        ordering = ["name"]
        constraints = [models.UniqueConstraint(fields=["repository", "name"], name="hub_dependency_unique")]
        verbose_name_plural = "dependencies"
