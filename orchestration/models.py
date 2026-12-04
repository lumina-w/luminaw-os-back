from django.db import models


class KnowledgeDocument(models.Model):
    """A documentation file indexed as agent context: *-docs repositories, standards and CLAUDE.md files."""

    class Kind(models.TextChoices):
        DOCS = "docs", "Documentation"
        STANDARDS = "standards", "Standards"
        GUIDE = "guide", "Repository guide (CLAUDE.md)"

    repository = models.CharField(max_length=140)
    path = models.CharField(max_length=300)
    kind = models.CharField(max_length=10, choices=Kind.choices)
    sha = models.CharField(max_length=64)
    title = models.CharField(max_length=300)
    content = models.TextField()
    indexed_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["repository", "path"]
        constraints = [models.UniqueConstraint(fields=["repository", "path"], name="knowledge_document_unique")]

    def __str__(self):
        return f"{self.repository}/{self.path}"


class Briefing(models.Model):
    """The operations agent's daily briefing: the facts it read and the summary it wrote."""

    date = models.DateField(unique=True)
    facts = models.JSONField(default=dict)
    summary = models.TextField()
    run = models.ForeignKey("work.Run", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    emailed_to = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date"]
