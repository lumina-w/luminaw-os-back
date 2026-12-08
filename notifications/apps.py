from django.apps import AppConfig


class NotificationsConfig(AppConfig):
    """In-app notifications for people and their Web Push delivery to the installed front."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "notifications"

    def ready(self):
        from notifications import signals  # noqa: F401  connects the task and event receivers
