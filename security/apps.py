from django.apps import AppConfig


class SecurityConfig(AppConfig):
    """Security and compliance (stage 3.3): the vulnerability lifecycle with deadlines, AppSec audits run as
    tasks, the dependency policy, access reviews, the secret rotation workflow and the privacy register."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "security"
