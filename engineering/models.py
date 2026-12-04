from django.conf import settings
from django.db import models


class Release(models.Model):
    """A GitHub release of a repository, as last read."""

    repository = models.ForeignKey("hub.Repository", on_delete=models.CASCADE, related_name="releases")
    tag = models.CharField(max_length=100)
    name = models.CharField(max_length=200, blank=True)
    url = models.URLField(max_length=300)
    prerelease = models.BooleanField(default=False)
    notes = models.TextField(blank=True)
    published_at = models.DateTimeField()

    class Meta:
        ordering = ["-published_at"]
        constraints = [models.UniqueConstraint(fields=["repository", "tag"], name="engineering_release_unique")]

    def __str__(self):
        return f"{self.repository} {self.tag}"


class Deployment(models.Model):
    """A GitHub deployment and its latest status."""

    class Status(models.TextChoices):
        QUEUED = "queued", "Queued"
        IN_PROGRESS = "in_progress", "In progress"
        SUCCESS = "success", "Succeeded"
        FAILURE = "failure", "Failed"
        ERROR = "error", "Error"
        INACTIVE = "inactive", "Replaced"
        UNKNOWN = "unknown", "Unknown"

    repository = models.ForeignKey("hub.Repository", on_delete=models.CASCADE, related_name="deployments")
    external_id = models.BigIntegerField()
    environment = models.CharField(max_length=60)
    ref = models.CharField(max_length=200, blank=True)
    sha = models.CharField(max_length=40, blank=True)
    creator = models.CharField(max_length=100, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.UNKNOWN)
    url = models.URLField(max_length=300, blank=True)
    created_at = models.DateTimeField()
    updated_at = models.DateTimeField()

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["repository", "external_id"], name="engineering_deployment_unique")]


class TestSnapshot(models.Model):
    """The check runs of a repository's default branch on one day: the test suite health trend."""

    __test__ = False  # not a test case

    repository = models.ForeignKey("hub.Repository", on_delete=models.CASCADE, related_name="test_snapshots")
    taken_on = models.DateField()
    total = models.PositiveIntegerField(default=0)
    passed = models.PositiveIntegerField(default=0)
    failed = models.PositiveIntegerField(default=0)
    failing = models.JSONField(default=list, blank=True, help_text="Names of the failing checks.")

    class Meta:
        ordering = ["-taken_on"]
        constraints = [models.UniqueConstraint(fields=["repository", "taken_on"], name="engineering_snapshot_unique")]


class TechDebt(models.Model):
    class Impact(models.TextChoices):
        HIGH = "high", "High"
        MEDIUM = "medium", "Medium"
        LOW = "low", "Low"

    class Effort(models.TextChoices):
        SMALL = "s", "Small"
        MEDIUM = "m", "Medium"
        LARGE = "l", "Large"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        PLANNED = "planned", "Planned"
        RESOLVED = "resolved", "Resolved"
        WONT_FIX = "wont_fix", "Will not fix"

    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="tech_debt")
    repository = models.ForeignKey("hub.Repository", on_delete=models.SET_NULL, null=True, blank=True, related_name="tech_debt")
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    impact = models.CharField(max_length=8, choices=Impact.choices, default=Impact.MEDIUM)
    effort = models.CharField(max_length=1, choices=Effort.choices, default=Effort.MEDIUM)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)
    task = models.ForeignKey("work.Task", on_delete=models.SET_NULL, null=True, blank=True, related_name="tech_debt")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["status", "-created_at"]
        verbose_name_plural = "technical debt"

    def __str__(self):
        return self.title


class StandardsRule(models.Model):
    """A dev-standards rule every repository it applies to must meet."""

    class Kind(models.TextChoices):
        FILE = "file", "File exists"
        SAME_AS = "same_as", "File identical to the reference"
        PACKAGE = "package", "Package on its latest release"

    name = models.CharField(max_length=120, unique=True)
    kind = models.CharField(max_length=8, choices=Kind.choices)
    path = models.CharField(max_length=200, blank=True, help_text="Repository path for file rules.")
    reference_repository = models.CharField(max_length=140, blank=True, help_text="owner/name holding the canonical copy (same_as).")
    package = models.CharField(max_length=214, blank=True, help_text="npm package of a registered design system or standards package.")
    repositories = models.JSONField(default=list, blank=True, help_text="owner/name list it applies to; empty means every repository.")
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

    def applies_to(self, repository):
        return self.active and (not self.repositories or repository.full_name in self.repositories)


class StandardsResult(models.Model):
    repository = models.ForeignKey("hub.Repository", on_delete=models.CASCADE, related_name="standards_results")
    rule = models.ForeignKey(StandardsRule, on_delete=models.CASCADE, related_name="results")
    passed = models.BooleanField()
    detail = models.CharField(max_length=300, blank=True)
    checked_at = models.DateTimeField()

    class Meta:
        ordering = ["repository__full_name", "rule__name"]
        constraints = [models.UniqueConstraint(fields=["repository", "rule"], name="engineering_standards_result_unique")]


class ArchitectureProposal(models.Model):
    """An implementation proposal and its ADR draft, written by the architecture agent and decided by the owner."""

    class Status(models.TextChoices):
        REQUESTED = "requested", "Requested"
        DRAFT = "draft", "Draft"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"

    objective = models.ForeignKey("work.Objective", on_delete=models.SET_NULL, null=True, blank=True, related_name="architecture_proposals")
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="architecture_proposals")
    title = models.CharField(max_length=200)
    request = models.TextField(help_text="What needs a design decision.")
    context = models.TextField(blank=True)
    proposal = models.TextField(blank=True, help_text="The implementation proposal.")
    decision = models.TextField(blank=True)
    alternatives = models.JSONField(default=list, blank=True)
    consequences = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.REQUESTED)
    adr_number = models.PositiveIntegerField(null=True, blank=True, unique=True)
    written_by_agent = models.BooleanField(default=False)
    run = models.ForeignKey("work.Run", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    decided_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    decided_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title

    def adr_markdown(self):
        number = f"{self.adr_number:04d}" if self.adr_number else "draft"
        lines = [f"# ADR {number}: {self.title}", "", f"Status: {self.get_status_display()}", "", "## Context", "", self.context or self.request, "", "## Decision", "", self.decision]
        if self.alternatives:
            lines += ["", "## Alternatives considered", ""] + [f"- {item}" for item in self.alternatives]
        lines += ["", "## Consequences", "", self.consequences]
        if self.proposal:
            lines += ["", "## Implementation", "", self.proposal]
        return "\n".join(lines).strip() + "\n"
