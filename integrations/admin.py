from django.contrib import admin

from integrations.models import ActivityDaily, CommercialEvent, ExternalAccount, MetricSnapshot, ProductSource, SyncRun


@admin.register(ProductSource)
class ProductSourceAdmin(admin.ModelAdmin):
    list_display = ["name", "slug", "enabled", "environment", "contract_version", "meta_checked_at"]
    readonly_fields = [
        "environment", "contract_version", "capabilities", "reporting_timezone", "meta_checked_at", "event_cursor",
        "accounts_watermark", "activity_through", "reconcile_requested", "consecutive_failures", "circuit_open_until",
        "full_cursor", "full_started_at", "lease_until",
    ]


class ReadOnlyAdmin(admin.ModelAdmin):
    """Replica rows change only through the sync jobs."""

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(SyncRun)
class SyncRunAdmin(ReadOnlyAdmin):
    list_display = ["started_at", "source", "kind", "status", "records", "created", "updated", "skipped", "retries", "drift_count", "error_code"]
    list_filter = ["source", "kind", "status"]


@admin.register(ExternalAccount)
class ExternalAccountAdmin(ReadOnlyAdmin):
    list_display = ["external_id", "source", "status", "erased", "source_created_at", "client"]
    list_filter = ["source", "status", "erased"]
    search_fields = ["external_id"]

    def has_change_permission(self, request, obj=None):
        # Linking a B2B account to a CRM client is the one manual edit.
        return request.user.is_superuser

    def get_readonly_fields(self, request, obj=None):
        return [field.name for field in self.model._meta.fields if field.name != "client"]


@admin.register(CommercialEvent)
class CommercialEventAdmin(ReadOnlyAdmin):
    list_display = ["sequence", "source", "type", "occurred_at", "account_id"]
    list_filter = ["source", "type"]


@admin.register(ActivityDaily)
class ActivityDailyAdmin(ReadOnlyAdmin):
    list_display = ["date", "source", "registered_users", "active_users_1d", "active_users_30d"]
    list_filter = ["source"]


@admin.register(MetricSnapshot)
class MetricSnapshotAdmin(ReadOnlyAdmin):
    list_display = ["date", "source", "metric", "value", "definition_version"]
    list_filter = ["source", "metric"]
