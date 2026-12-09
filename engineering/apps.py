from django.apps import AppConfig


class EngineeringConfig(AppConfig):
    """Engineering (stage 3.1): releases and deployments history, the technical debt register, test suite health,
    dev-standards conformance per repository with drift alerts, and the architecture agent."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "engineering"

    def ready(self):
        from engineering import actions  # noqa: F401  registers the engineering actions
