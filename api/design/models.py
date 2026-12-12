from django.conf import settings
from django.db import models


class DesignRelease(models.Model):
    """A published version of a design system or standards package, read from its repository's releases."""

    design_system = models.ForeignKey("infra.DesignSystem", on_delete=models.CASCADE, related_name="releases")
    version = models.CharField(max_length=60)
    url = models.URLField(max_length=300, blank=True)
    notes = models.TextField(blank=True)
    released_at = models.DateTimeField()

    class Meta:
        ordering = ["-released_at"]
        constraints = [models.UniqueConstraint(fields=["design_system", "version"], name="design_release_unique")]

    def __str__(self):
        return f"{self.design_system} {self.version}"


class TokenChange(models.Model):
    """A design token that was added, changed or removed, and the release that carries it."""

    class Kind(models.TextChoices):
        ADDED = "added", "Added"
        CHANGED = "changed", "Changed"
        REMOVED = "removed", "Removed"

    design_system = models.ForeignKey("infra.DesignSystem", on_delete=models.CASCADE, related_name="token_changes")
    release = models.ForeignKey(DesignRelease, on_delete=models.SET_NULL, null=True, blank=True, related_name="token_changes")
    token = models.CharField(max_length=120, help_text="For example --color-primary or space.4.")
    kind = models.CharField(max_length=8, choices=Kind.choices)
    before = models.CharField(max_length=200, blank=True)
    after = models.CharField(max_length=200, blank=True)
    note = models.CharField(max_length=300, blank=True)
    breaking = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class DesignReview(models.Model):
    """A UI or accessibility review of a product, or the requirements of a feature, by the design agent."""

    class Kind(models.TextChoices):
        UI = "ui", "UI review"
        ACCESSIBILITY = "accessibility", "Accessibility review"
        REQUIREMENTS = "requirements", "Feature requirements"

    class Status(models.TextChoices):
        REQUESTED = "requested", "Requested"
        DRAFT = "draft", "Draft"
        APPROVED = "approved", "Approved"

    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="design_reviews")
    objective = models.ForeignKey("work.Objective", on_delete=models.SET_NULL, null=True, blank=True, related_name="design_reviews")
    kind = models.CharField(max_length=14, choices=Kind.choices)
    title = models.CharField(max_length=200)
    request = models.TextField(help_text="What to review, or the feature to specify.")
    url = models.URLField(max_length=300, blank=True, help_text="The page or flow reviewed, for reference.")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.REQUESTED)
    summary = models.TextField(blank=True)
    findings = models.JSONField(default=list, blank=True, help_text="[{severity, title, detail, guideline}]")
    requirements = models.JSONField(default=list, blank=True, help_text="[{title, detail, acceptance_criteria}]")
    written_by_agent = models.BooleanField(default=False)
    run = models.ForeignKey("work.Run", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    approved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class BrandAsset(models.Model):
    """A visual identity asset of the company or a product. The file lives where the URL points."""

    class Kind(models.TextChoices):
        LOGO = "logo", "Logo"
        ICON = "icon", "Icon"
        PALETTE = "palette", "Palette"
        TYPOGRAPHY = "typography", "Typography"
        GUIDELINE = "guideline", "Brand guideline"
        TEMPLATE = "template", "Template"
        OTHER = "other", "Other"

    product = models.ForeignKey("os_ui.Product", on_delete=models.CASCADE, null=True, blank=True, related_name="brand_assets")
    kind = models.CharField(max_length=10, choices=Kind.choices)
    name = models.CharField(max_length=160)
    url = models.URLField(max_length=300)
    version = models.CharField(max_length=40, blank=True)
    notes = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["product__name", "kind", "name"]

    def __str__(self):
        return self.name
