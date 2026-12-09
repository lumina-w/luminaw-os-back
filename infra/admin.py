from django.contrib import admin

from infra.models import Alert, ChecklistItem, Credential, DesignSystem, Incident, Resource, Subscription

for model in (Resource, ChecklistItem, Credential, DesignSystem, Incident, Subscription):
    admin.site.register(model)


@admin.register(Alert)
class AlertAdmin(admin.ModelAdmin):
    list_display = ["title", "kind", "severity", "opened_at", "resolved_at"]
    list_filter = ["kind", "severity"]
