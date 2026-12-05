from datetime import timedelta

from django.conf import settings
from django.db import models


class Entry(models.Model):
    """One knowledge source. Synced ones mirror GitHub docs, the handbook, procedures and accepted ADRs; manual ones
    (policies, manuals, business context) are written here."""

    class Kind(models.TextChoices):
        DOCUMENTATION = "documentation", "Technical documentation"
        STANDARDS = "standards", "Standards"
        GUIDE = "guide", "Repository guide"
        PROCEDURE = "procedure", "Operating procedure"
        POLICY = "policy", "Policy"
        ADR = "adr", "Architecture decision"
        MANUAL = "manual", "Manual"
        CONTEXT = "context", "Business context"
        HANDBOOK = "handbook", "Handbook"

    class Source(models.TextChoices):
        GITHUB = "github", "GitHub"
        HANDBOOK = "handbook", "Handbook"
        PROCESS = "process", "Procedures"
        ADR = "adr", "Architecture proposals"
        MANUAL = "manual", "Written here"

    ref = models.CharField(max_length=400, unique=True, help_text="Source and id, for example github:owner/repo/docs/x.md.")
    source = models.CharField(max_length=8, choices=Source.choices)
    kind = models.CharField(max_length=13, choices=Kind.choices)
    title = models.CharField(max_length=300)
    url = models.URLField(max_length=400, blank=True)
    content = models.TextField()
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="knowledge_entries")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+", help_text="Who keeps it up to date.")
    source_updated_at = models.DateTimeField(null=True, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_every_days = models.PositiveIntegerField(default=180)
    indexed_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["kind", "title"]
        verbose_name_plural = "entries"

    def __str__(self):
        return self.title

    @property
    def review_due(self):
        last = max(filter(None, [self.source_updated_at, self.reviewed_at]), default=None)
        return (last + timedelta(days=self.review_every_days)).date() if last else None


class Chunk(models.Model):
    """A passage of an entry with its normalized terms, the unit search ranks and answers cite."""

    entry = models.ForeignKey(Entry, on_delete=models.CASCADE, related_name="chunks")
    position = models.PositiveIntegerField()
    text = models.TextField()
    terms = models.TextField(help_text="Normalized terms separated by spaces.")
    length = models.PositiveIntegerField()

    class Meta:
        ordering = ["entry", "position"]
        constraints = [models.UniqueConstraint(fields=["entry", "position"], name="knowledgebase_chunk_unique")]


class Question(models.Model):
    """A question answered by the knowledge agent, with the sources it cited."""

    question = models.TextField()
    answer = models.TextField(blank=True)
    citations = models.JSONField(default=list, blank=True, help_text="[{n, entry, title, url, chunk}]")
    answered = models.BooleanField(default=False, help_text="False when the sources did not hold the answer.")
    asked_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    run = models.ForeignKey("work.Run", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
