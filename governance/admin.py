from django.contrib import admin

from .models import Approval, Membership


@admin.register(Membership)
class MembershipAdmin(admin.ModelAdmin):
    list_display = ["user", "updated_at"]
    filter_horizontal = ["products"]
    search_fields = ["user__username", "user__email"]


@admin.register(Approval)
class ApprovalAdmin(admin.ModelAdmin):
    """Decisions go through the API so they are applied and validated once; admin only reads the history."""

    list_display = ["created_at", "resource", "action", "object_label", "requested_by", "status", "decided_by"]
    list_filter = ["status", "resource", "action"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
