from django.contrib import admin

from governance.models import Approval, ChangeRecord, Membership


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


@admin.register(ChangeRecord)
class ChangeRecordAdmin(admin.ModelAdmin):
    """Append-only: nobody adds, edits or deletes audit records."""

    list_display = ["created_at", "actor_label", "action", "object_type", "object_label"]
    list_filter = ["action", "object_type"]
    search_fields = ["actor_label", "object_label"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
