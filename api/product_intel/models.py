from django.conf import settings
from django.db import models


class RoadmapItem(models.Model):
    """One entry of a product roadmap. A released item points at the release that shipped it."""

    class Status(models.TextChoices):
        IDEA = "idea", "Idea"
        PLANNED = "planned", "Planned"
        IN_PROGRESS = "in_progress", "In progress"
        RELEASED = "released", "Released"
        DROPPED = "dropped", "Dropped"

    class Horizon(models.TextChoices):
        NOW = "now", "Now"
        NEXT = "next", "Next"
        LATER = "later", "Later"

    product = models.ForeignKey("os_ui.Product", on_delete=models.CASCADE, related_name="roadmap")
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.IDEA)
    horizon = models.CharField(max_length=6, choices=Horizon.choices, default=Horizon.LATER)
    target_quarter = models.CharField(max_length=7, blank=True, help_text="YYYY-Qn, for example 2027-Q1.")
    feature_key = models.CharField(max_length=80, blank=True, help_text="The catalog feature it builds or changes, when there is one.")
    objective = models.ForeignKey("work.Objective", on_delete=models.SET_NULL, null=True, blank=True, related_name="roadmap_items")
    release = models.ForeignKey("engineering.Release", on_delete=models.SET_NULL, null=True, blank=True, related_name="roadmap_items")
    position = models.PositiveIntegerField(default=0)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)
    released_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["product__name", "horizon", "position", "pk"]

    def __str__(self):
        return self.title
