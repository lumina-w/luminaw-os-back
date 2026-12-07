from datetime import timedelta

from django.conf import settings
from django.db import models

from work.models import Department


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

    class Sensitivity(models.TextChoices):
        PUBLIC = "public", "Public"
        INTERNAL = "internal", "Internal"
        CONFIDENTIAL = "confidential", "Confidential: its departments only"
        OWNER = "owner", "Owner only"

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
    departments = models.JSONField(default=list, blank=True, help_text="Departments (work.models.Department) the entry belongs to; empty and not company-wide means not classified yet.")
    company_wide = models.BooleanField(default=False, help_text="Belongs to every department, like the handbook.")
    services = models.ManyToManyField("os_ui.Service", blank=True, related_name="knowledge_entries")
    clients = models.ManyToManyField("os_ui.Client", blank=True, related_name="knowledge_entries")
    sensitivity = models.CharField(max_length=12, choices=Sensitivity.choices, default=Sensitivity.INTERNAL)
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
    def classified(self):
        return self.company_wide or bool(self.departments)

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


class EvalCase(models.Model):
    """A question of the reference set with what a right answer must hold. Business facts live here, in the
    database, never in the public repository."""

    class Kind(models.TextChoices):
        DOCUMENT = "document", "Answered by a document"
        DATA = "data", "Answered by live data"
        UNANSWERABLE = "unanswerable", "Not in the sources"

    question = models.TextField()
    kind = models.CharField(max_length=12, choices=Kind.choices)
    department = models.CharField(max_length=20, choices=Department.choices)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    expected_refs = models.JSONField(default=list, blank=True, help_text="Entry refs that hold the answer, for example handbook:vacations.")
    expected_facts = models.JSONField(default=list, blank=True, help_text="Short phrases or figures a right answer must contain.")
    notes = models.TextField(blank=True)
    active = models.BooleanField(default=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["department", "pk"]

    def __str__(self):
        return self.question[:80]


class EvalRun(models.Model):
    """One pass over the active reference set. Retrieval mode only searches (free); full mode also asks the agent."""

    class Mode(models.TextChoices):
        RETRIEVAL = "retrieval", "Retrieval only"
        FULL = "full", "Retrieval and answers"

    mode = models.CharField(max_length=9, choices=Mode.choices)
    metrics = models.JSONField(default=dict, blank=True)
    cases = models.PositiveIntegerField(default=0)
    started_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at"]


class EvalResult(models.Model):
    run = models.ForeignKey(EvalRun, on_delete=models.CASCADE, related_name="results")
    case = models.ForeignKey(EvalCase, on_delete=models.SET_NULL, null=True, related_name="results")
    question = models.TextField(help_text="The question as it was when the run happened.")
    kind = models.CharField(max_length=12, choices=EvalCase.Kind.choices)
    department = models.CharField(max_length=20, choices=Department.choices)
    retrieved_refs = models.JSONField(default=list)
    retrieval_hit = models.BooleanField(null=True, help_text="An expected entry was among the passages; null when none is expected.")
    answer = models.TextField(blank=True)
    answered = models.BooleanField(null=True)
    cited_refs = models.JSONField(default=list)
    correct = models.BooleanField(null=True, help_text="Full mode: right answer, or a right refusal.")
    invented = models.BooleanField(null=True, help_text="Full mode: answered a question its sources do not hold.")
    citation_precision = models.FloatField(null=True)
    unsupported_numbers = models.JSONField(default=list, help_text="Figures in the answer found in no cited passage.")
    cost_usd = models.DecimalField(max_digits=10, decimal_places=4, default=0)
    error = models.TextField(blank=True)

    class Meta:
        ordering = ["run", "pk"]
