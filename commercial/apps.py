from django.apps import AppConfig


class CommercialConfig(AppConfig):
    """Complete commercial cycle (stage 2.1): proposals with versions and approval, contracts, demos and
    renewals, and the commercial agent that drafts follow-ups and proposals."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "commercial"

    def ready(self):
        from commercial import actions  # noqa: F401  registers the commercial actions
