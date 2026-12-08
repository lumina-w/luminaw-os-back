from django.apps import AppConfig


class WorkConfig(AppConfig):
    """Objectives, tasks, the event bus and the automations that run on the job queue."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "work"

    def ready(self):
        from work import actions  # noqa: F401  registers the built-in actions
