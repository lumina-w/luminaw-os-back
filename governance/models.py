from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

from .roles import ALLOWED_SECTIONS, Section


class Membership(models.Model):
    """What a non-owner collaborator may see: assigned products and sections. Owners need no membership."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="os_membership")
    products = models.ManyToManyField("os_ui.Product", blank=True, related_name="memberships")
    sections = models.JSONField(default=list, blank=True, help_text="Sections granted within the limits of the role.")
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
