from django.contrib import admin

from hub.models import Integration, IntegrationActivity, Repository, SecurityAlert

admin.site.register(Integration)
admin.site.register(Repository)


@admin.register(IntegrationActivity)
class IntegrationActivityAdmin(admin.ModelAdmin):
    list_display = ["integration", "action", "ok", "created_at"]

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(SecurityAlert)
class SecurityAlertAdmin(admin.ModelAdmin):
    list_display = ["repository", "kind", "severity", "summary", "opened_at"]
    list_filter = ["kind", "severity"]
