from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone


class Severity(models.TextChoices):
    CRITICAL = "critical", "Critical"
    HIGH = "high", "High"
    MEDIUM = "medium", "Medium"
    LOW = "low", "Low"


class SecurityPolicy(models.Model):
    """Singleton: days to fix a vulnerability per severity and how often access is reviewed."""

    critical_days = models.PositiveIntegerField(default=7)
    high_days = models.PositiveIntegerField(default=30)
    medium_days = models.PositiveIntegerField(default=90)
    low_days = models.PositiveIntegerField(default=180)
    access_review_every_days = models.PositiveIntegerField(default=90)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def current(cls):
        return cls.objects.get_or_create(pk=1)[0]

    def deadline(self, severity, opened):
        days = {Severity.CRITICAL: self.critical_days, Severity.HIGH: self.high_days, Severity.MEDIUM: self.medium_days}.get(severity, self.low_days)
        return timezone.localdate(opened) + timedelta(days=days)


class SecurityAudit(models.Model):
    """A SAST, DAST or manual AppSec audit, run as a task; GitHub ones go to the AppSec agent's label."""

    class Kind(models.TextChoices):
        SAST = "sast", "SAST"
        DAST = "dast", "DAST"
        REVIEW = "review", "Manual review"

    class Status(models.TextChoices):
        REQUESTED = "requested", "Requested"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    kind = models.CharField(max_length=6, choices=Kind.choices)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="security_audits")
    repository = models.ForeignKey("hub.Repository", on_delete=models.SET_NULL, null=True, blank=True, related_name="security_audits")
    target_url = models.URLField(max_length=300, blank=True, help_text="What a DAST run probes.")
    scope = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.REQUESTED)
    task = models.ForeignKey("work.Task", on_delete=models.SET_NULL, null=True, blank=True, related_name="security_audits")
    issue_url = models.URLField(max_length=300, blank=True)
    summary = models.TextField(blank=True)
    report_url = models.URLField(max_length=300, blank=True)
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.get_kind_display()} {self.repository or self.target_url or self.product or ''}".strip()


class Vulnerability(models.Model):
    class Source(models.TextChoices):
        GITHUB = "github", "GitHub alert"
        AUDIT = "audit", "Audit finding"
        MANUAL = "manual", "Reported"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        IN_PROGRESS = "in_progress", "Being fixed"
        FIXED = "fixed", "Fixed"
        ACCEPTED = "accepted", "Risk accepted"
        FALSE_POSITIVE = "false_positive", "False positive"

    CLOSED = (Status.FIXED, Status.ACCEPTED, Status.FALSE_POSITIVE)

    source = models.CharField(max_length=6, choices=Source.choices, default=Source.MANUAL)
    hub_alert = models.OneToOneField("hub.SecurityAlert", on_delete=models.SET_NULL, null=True, blank=True, related_name="vulnerability")
    audit = models.ForeignKey(SecurityAudit, on_delete=models.SET_NULL, null=True, blank=True, related_name="findings")
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="vulnerabilities")
    repository = models.ForeignKey("hub.Repository", on_delete=models.SET_NULL, null=True, blank=True, related_name="vulnerabilities")
    title = models.CharField(max_length=300)
    detail = models.TextField(blank=True)
    url = models.URLField(max_length=300, blank=True)
    severity = models.CharField(max_length=8, choices=Severity.choices, default=Severity.MEDIUM)
    status = models.CharField(max_length=14, choices=Status.choices, default=Status.OPEN)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    due_on = models.DateField()
    task = models.ForeignKey("work.Task", on_delete=models.SET_NULL, null=True, blank=True, related_name="vulnerabilities")
    resolution = models.TextField(blank=True)
    opened_at = models.DateTimeField(default=timezone.now)
    closed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["status", "due_on"]
        verbose_name_plural = "vulnerabilities"

    def __str__(self):
        return self.title


class DependencyRule(models.Model):
    """The dependency policy: a banned package, or a minimum version every repository must use."""

    class Kind(models.TextChoices):
        BANNED = "banned", "Banned"
        MINIMUM = "minimum", "Minimum version"

    package = models.CharField(max_length=214)
    kind = models.CharField(max_length=8, choices=Kind.choices)
    minimum_version = models.CharField(max_length=60, blank=True)
    reason = models.CharField(max_length=300, blank=True)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["package"]
        constraints = [models.UniqueConstraint(fields=["package", "kind"], name="security_dependency_rule_unique")]

    def __str__(self):
        return f"{self.package} {self.kind}"


class AccessReview(models.Model):
    class Status(models.TextChoices):
        OPEN = "open", "Open"
        COMPLETED = "completed", "Completed"

    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)
    started_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at"]


class AccessReviewItem(models.Model):
    """One principal with access, as it was when the review started, and the owner's decision."""

    class Subject(models.TextChoices):
        PERSON = "person", "Person"
        AGENT = "agent", "Agent"
        INTEGRATION = "integration", "Integration"

    class Decision(models.TextChoices):
        PENDING = "pending", "Pending"
        KEEP = "keep", "Keep"
        REVOKE = "revoke", "Revoke"

    review = models.ForeignKey(AccessReview, on_delete=models.CASCADE, related_name="items")
    subject = models.CharField(max_length=12, choices=Subject.choices)
    subject_id = models.PositiveBigIntegerField()
    label = models.CharField(max_length=200)
    access = models.CharField(max_length=500, blank=True, help_text="Role, products, sections or scopes at review time.")
    last_seen_at = models.DateTimeField(null=True, blank=True)
    decision = models.CharField(max_length=8, choices=Decision.choices, default=Decision.PENDING)
    note = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["subject", "label"]
        constraints = [models.UniqueConstraint(fields=["review", "subject", "subject_id"], name="security_review_item_unique")]


class SecretRotation(models.Model):
    """The rotation of one credential: a task for its owner, closed when the new value is in place."""

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        DONE = "done", "Rotated"

    credential = models.ForeignKey("infra.Credential", on_delete=models.CASCADE, related_name="rotations")
    status = models.CharField(max_length=4, choices=Status.choices, default=Status.OPEN)
    task = models.ForeignKey("work.Task", on_delete=models.SET_NULL, null=True, blank=True, related_name="secret_rotations")
    note = models.CharField(max_length=300, blank=True, help_text="Never the secret.")
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    requested_at = models.DateTimeField(auto_now_add=True)
    completed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-requested_at"]
        constraints = [models.UniqueConstraint(fields=["credential"], condition=models.Q(status="open"), name="security_rotation_one_open")]


class PersonalDataRecord(models.Model):
    """An entry of the personal data inventory: what is kept, why, on what basis and for how long."""

    class Basis(models.TextChoices):
        CONSENT = "consent", "Consent"
        CONTRACT = "contract", "Contract"
        LEGAL = "legal_obligation", "Legal obligation"
        LEGITIMATE = "legitimate_interest", "Legitimate interest"

    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="personal_data")
    name = models.CharField(max_length=160)
    data_subjects = models.CharField(max_length=200, help_text="Whose data, for example customers' employees.")
    data_fields = models.TextField(help_text="What is kept.")
    purpose = models.TextField()
    legal_basis = models.CharField(max_length=20, choices=Basis.choices)
    retention_days = models.PositiveIntegerField(null=True, blank=True)
    storage = models.CharField(max_length=200, blank=True, help_text="Where it lives.")
    processors = models.CharField(max_length=300, blank=True, help_text="Third parties that process it.")
    sensitive = models.BooleanField(default=False)
    reviewed_on = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["product__name", "name"]

    def __str__(self):
        return self.name


class LegalNotice(models.Model):
    class Kind(models.TextChoices):
        PRIVACY = "privacy", "Privacy policy"
        TERMS = "terms", "Terms of service"
        COOKIES = "cookies", "Cookie policy"
        DATA_PROCESSING = "dpa", "Data processing agreement"
        OTHER = "other", "Other"

    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="legal_notices")
    kind = models.CharField(max_length=8, choices=Kind.choices)
    title = models.CharField(max_length=200)
    url = models.URLField(max_length=300, blank=True)
    version = models.CharField(max_length=40, blank=True)
    published_on = models.DateField(null=True, blank=True)
    reviewed_on = models.DateField(null=True, blank=True)
    review_every_days = models.PositiveIntegerField(default=365)

    class Meta:
        ordering = ["product__name", "kind"]

    def __str__(self):
        return self.title

    @property
    def review_due(self):
        start = self.reviewed_on or self.published_on
        return start + timedelta(days=self.review_every_days) if start else None
