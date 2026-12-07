from django.contrib import admin

from work.models import Event, Objective, Run, Schedule, Task, Trigger


@admin.register(Objective)
class ObjectiveAdmin(admin.ModelAdmin):
    list_display = ["title", "status", "product", "created_at"]
    list_filter = ["status"]


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ["title", "status", "assignee", "action", "attempts", "created_at"]
    list_filter = ["status", "department"]
    raw_id_fields = ["objective", "event", "depends_on"]


@admin.register(Run)
class RunAdmin(admin.ModelAdmin):
    list_display = ["task", "attempt", "action", "status", "started_at", "finished_at"]
    list_filter = ["status", "action"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ["name", "source", "product", "created_at", "dispatched_at"]
    list_filter = ["name", "source"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


admin.site.register(Schedule)
admin.site.register(Trigger)
