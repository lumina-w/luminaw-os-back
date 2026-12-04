from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

from .roles import ALLOWED_SECTIONS, REQUESTABLE_SECTIONS, Section


class Membership(models.Model):
    """What a non-owner collaborator may see: assigned products and sections. Owners need no membership."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="os_membership")
    products = models.ManyToManyField("os_ui.Product", blank=True, related_name="memberships")
    sections = models.JSONField(default=list, blank=True, help_text="Sections granted within the limits of the role.")
    can_request_changes = models.BooleanField(
        default=False, help_text="Development and Commercial may request changes in their sections; the owner approves each one."
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["user__username"]

    def __str__(self):
        return f"{self.user} membership"

    def clean(self):
        from .access import role_from_groups

        unknown = set(self.sections) - set(Section.values)
        if unknown:
            raise ValidationError({"sections": f"Unknown sections: {', '.join(sorted(unknown))}."})
        role = role_from_groups(self.user) if self.user_id else None
        allowed = ALLOWED_SECTIONS.get(role)
        if allowed is not None and not set(self.sections) <= set(allowed):
            raise ValidationError({"sections": f"The {role.label} role cannot be granted these sections."})
        if self.can_request_changes and role not in REQUESTABLE_SECTIONS:
            raise ValidationError({"can_request_changes": "This role can never request changes."})


class Approval(models.Model):
    """A change requested by a person (later, an agent) that applies only after the owner approves it."""

    class Action(models.TextChoices):
        CREATE = "create", "Create"
        UPDATE = "update", "Update"
        DELETE = "delete", "Delete"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    resource = models.CharField(max_length=40, help_text="API resource, for example clients or tools.")
    action = models.CharField(max_length=10, choices=Action.choices)
    object_id = models.PositiveBigIntegerField(null=True, blank=True)
    object_label = models.CharField(max_length=200, blank=True)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="approvals")
    payload = models.JSONField(default=dict, blank=True, help_text="Proposed data, applied as sent.")
    before = models.JSONField(null=True, blank=True, help_text="The record as it was when the change was requested.")
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="approval_requests")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING, db_index=True)
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="approval_decisions"
    )
    decided_at = models.DateTimeField(null=True, blank=True)
    decision_note = models.TextField(blank=True)
    applied_object_id = models.PositiveBigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-pk"]

    def __str__(self):
        return f"{self.get_action_display()} {self.resource} by {self.requested_by} ({self.status})"
