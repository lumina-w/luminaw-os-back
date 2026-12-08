from django.conf import settings
from django.db import models


class Notification(models.Model):
    """Something that waits on one person. The front localizes it from `kind` and `params`."""

    class Kind(models.TextChoices):
        TASK_ASSIGNED = "task.assigned", "Task assigned"
        APPROVAL_REQUESTED = "approval.requested", "Approval requested"
        OBJECTIVE_REPORTED = "objective.reported", "Objective reported"

    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    kind = models.CharField(max_length=40, choices=Kind.choices)
    params = models.JSONField(default=dict, blank=True)
    object_type = models.CharField(max_length=40, blank=True, help_text="What the front opens: task, approval or objective.")
    object_id = models.PositiveBigIntegerField(null=True, blank=True)
    urgent = models.BooleanField(default=False, help_text="Someone needs the person now; it is pushed to their devices.")
    created_at = models.DateTimeField(auto_now_add=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["recipient", "read_at"], name="notification_unread_idx")]

    def __str__(self):
        return f"{self.kind} for {self.recipient_id}"


class PushSubscription(models.Model):
    """One browser or installed front of a person that receives Web Push (RFC 8030)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="push_subscriptions")
    endpoint = models.URLField(max_length=1024, unique=True)
    p256dh = models.CharField(max_length=255)
    auth = models.CharField(max_length=255)
    user_agent = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"Push subscription of {self.user_id}"
