from django.apps import AppConfig

class OsUiConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "os_ui"

    def ready(self):
        from os_ui import audit  # noqa: F401  (connects the sign-in signal receivers)
