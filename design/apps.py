from django.apps import AppConfig


class DesignConfig(AppConfig):
    """Design and UX (stage 3.4): component catalog versions, design token changes, UI and accessibility
    reviews and feature requirements by the design agent, and visual identity assets."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "design"

    def ready(self):
        from design import actions  # noqa: F401  registers the design agent action
