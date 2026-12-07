from django.apps import AppConfig


class FinanceConfig(AppConfig):
    """Complete finance (stage 2.3): invoices, expenses that the owner approves before payment, the daily TRM,
    subscription revenue from the commercial integration, cash flow, profitability and the finance agent."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "finance"

    def ready(self):
        from finance import actions  # noqa: F401  registers the finance actions
