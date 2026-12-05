from django.apps import AppConfig


class ExecutiveConfig(AppConfig):
    """Executive direction (Phase 4): KPIs with targets and their monthly history, the decision log, and the
    executive dashboard of revenue, profitability, product health, alerts and decisions."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "executive"
