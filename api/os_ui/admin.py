from django.contrib import admin
from os_ui.models import AuditEvent, Client, CommercialRelationship, ExternalLink, Opportunity, ProcessGuide, ProcessStep, Product, Service, ToolLink

admin.site.register([Client, CommercialRelationship, ExternalLink, Opportunity, ProcessGuide, ProcessStep, Product, Service, ToolLink])


@admin.register(AuditEvent)
class AuditEventAdmin(admin.ModelAdmin):
    list_display = ["created_at", "username", "action", "method", "path", "status_code"]
    list_filter = ["action"]
    search_fields = ["username", "path"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
