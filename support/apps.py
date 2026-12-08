from django.apps import AppConfig


class SupportConfig(AppConfig):
    """Support and customer success (stage 5.2): tickets with service levels, onboarding, satisfaction,
    churn risk, the customer help center, the cancellation process and the customer success agent."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "support"

    def ready(self):
        from support import actions  # noqa: F401  registers the customer success agent actions
