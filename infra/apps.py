from django.apps import AppConfig


class InfraConfig(AppConfig):
    """Basic platform: infrastructure inventory and live status, security posture, design systems,
    operating costs and the operations alerts that raise tasks."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "infra"

    def ready(self):
        from infra import devops  # noqa: F401  registers the DevOps actions
