from django.conf import settings
from django.db import models


class Snooze(models.Model):
    """One person hides one inbox item until a time. Items are computed, so only this preference is stored."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="attention_snoozes")
    key = models.CharField(max_length=200)
    until = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["until"]
        constraints = [models.UniqueConstraint(fields=["user", "key"], name="attention_snooze_unique")]
