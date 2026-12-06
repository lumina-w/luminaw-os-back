from django.db import models


class HandbookSection(models.Model):
    """A chapter of the internal handbook (what the OS is, processes, standards)."""

    slug = models.SlugField(max_length=80, unique=True)
    title_en = models.CharField(max_length=160)
    title_es = models.CharField(max_length=160)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["position", "slug"]

    def __str__(self):
        return self.title_en


class HandbookArticle(models.Model):
    """An internal page for people who work at Lúmina W. Bodies are plain text; a blank line starts a paragraph."""

    section = models.ForeignKey(HandbookSection, on_delete=models.PROTECT, related_name="articles")
    slug = models.SlugField(max_length=80, unique=True)
    title_en = models.CharField(max_length=160)
    title_es = models.CharField(max_length=160)
    summary_en = models.CharField(max_length=300, blank=True)
    summary_es = models.CharField(max_length=300, blank=True)
    body_en = models.TextField()
    body_es = models.TextField()
    module = models.CharField(
        max_length=40,
        blank=True,
        db_index=True,
        help_text="Frontend module key (for example crm) whose help link opens this article.",
    )
    position = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["section__position", "position", "slug"]

    def __str__(self):
        return self.title_en
