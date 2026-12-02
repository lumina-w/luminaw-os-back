import os
import subprocess
import sys
from datetime import date

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ImproperlyConfigured, ValidationError
from django.test import TestCase
from django.urls import reverse

from config.environment import database_from_url

from .models import Client, CommercialRelationship, ExternalLink, Opportunity, ProcessGuide, ProcessStep, Product


class PhaseZeroFlowTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(username="owner", password="safe-password")
        self.terracore = Product.objects.create(name="TerraCore", product_type="web_application", description="Test product", state="active")
        ExternalLink.objects.create(product=self.terracore, name="Administration", url="https://admin.example.test")

    def test_private_routes_redirect_without_session(self):
        response = self.client.get(reverse("dashboard"))
        self.assertRedirects(response, f"{reverse('login')}?next={reverse('dashboard')}")
        self.assertEqual(self.client.post(reverse("opportunity-form"), {}).status_code, 302)

    def test_opportunity_is_visible_on_dashboard_and_winning_is_idempotent(self):
        self.client.force_login(self.user)
        response = self.client.post(reverse("opportunity-form"), {"party_name": "Northwind", "client": "", "interest_id": f"product:{self.terracore.pk}", "stage": "conversation", "next_action": "Send a walkthrough", "follow_up_date": date.today().isoformat()})
        self.assertRedirects(response, reverse("opportunity-list"))
        opportunity = Opportunity.objects.get(party_name="Northwind")
        dashboard = self.client.get(reverse("dashboard"))
        self.assertContains(dashboard, "Northwind")
        payload = {"new_client_name": "Northwind", "contact_name": "Nora Wind", "email": "nora@northwind.example.test", "terra_account_url": "https://admin.example.test/accounts/northwind"}
        self.client.post(reverse("opportunity-win", args=[opportunity.pk]), payload)
        self.client.post(reverse("opportunity-win", args=[opportunity.pk]), payload)
        client = Client.objects.get(name="Northwind")
        self.assertEqual(CommercialRelationship.objects.filter(client=client, product=self.terracore).count(), 1)
        detail = self.client.get(reverse("product-detail", args=[self.terracore.pk]))
        self.assertContains(detail, "Northwind")
        self.assertContains(detail, "https://admin.example.test")

    def test_guide_is_readable_after_login(self):
        guide = ProcessGuide.objects.create(title="Register a client", when_to_use="When a new client is confirmed.")
        ProcessStep.objects.create(guide=guide, position=1, content="Create the client record.")
        self.client.force_login(self.user)
        response = self.client.get(reverse("guide-detail", args=[guide.pk]))
        self.assertContains(response, "Create the client record.")

    def test_profile_and_custom_product_link_are_readable_after_login(self):
        self.client.force_login(self.user)
        profile = self.client.get(reverse("profile"))
        self.assertContains(profile, "owner")
        response = self.client.post(reverse("product-link-create", args=[self.terracore.pk]), {"name": "Railway production", "url": "https://railway.app", "description": "Production deployment."})
        self.assertRedirects(response, reverse("product-detail", args=[self.terracore.pk]))
        self.assertContains(self.client.get(reverse("product-detail", args=[self.terracore.pk])), "Railway production")


def load_settings_in_subprocess(env):
    """Import the settings module in a clean interpreter so module-level checks run with the given environment."""
    clean_env = {key: value for key, value in os.environ.items() if not key.startswith("DJANGO_") and key != "DATABASE_URL"}
    clean_env.update(env)
    return subprocess.run([sys.executable, "-c", "import config.settings"], cwd=settings.BASE_DIR, env=clean_env, capture_output=True, text=True, timeout=60)


class SettingsHardeningTests(TestCase):
    def test_production_is_the_default_and_requires_a_secret_key(self):
        result = load_settings_in_subprocess({})
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("DJANGO_SECRET_KEY is required", result.stderr)

    def test_production_requires_a_database_url(self):
        result = load_settings_in_subprocess({"DJANGO_SECRET_KEY": "x" * 60})
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("DATABASE_URL is required", result.stderr)

    def test_production_settings_load_with_secret_and_database(self):
        result = load_settings_in_subprocess({"DJANGO_SECRET_KEY": "x" * 60, "DATABASE_URL": "postgresql://os@db.example.test/os"})
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_debug_opts_in_to_the_development_fallbacks(self):
        result = load_settings_in_subprocess({"DJANGO_DEBUG": "true"})
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_database_url_keeps_query_options_and_decodes_credentials(self):
        config = database_from_url("postgresql://os%40app:p%2Fss@db.example.test:6543/lumina%5Fos?sslmode=require&connect_timeout=5", conn_max_age=30)
        self.assertEqual(config["USER"], "os@app")
        self.assertEqual(config["PASSWORD"], "p/ss")
        self.assertEqual(config["NAME"], "lumina_os")
        self.assertEqual(config["PORT"], 6543)
        self.assertEqual(config["OPTIONS"], {"sslmode": "require", "connect_timeout": "5"})
        self.assertEqual(config["CONN_MAX_AGE"], 30)
        self.assertTrue(config["CONN_HEALTH_CHECKS"])

    def test_database_url_rejects_other_schemes_and_missing_names(self):
        with self.assertRaises(ImproperlyConfigured):
            database_from_url("mysql://os@db.example.test/os")
        with self.assertRaises(ImproperlyConfigured):
            database_from_url("postgresql://os@db.example.test/")

    def test_short_and_common_passwords_are_rejected(self):
        with self.assertRaises(ValidationError):
            validate_password("short-pass")
        with self.assertRaises(ValidationError):
            validate_password("password1234")
        validate_password("a-long-and-uncommon-passphrase")

    def test_responses_carry_the_content_security_policy(self):
        response = self.client.get(reverse("login"))
        self.assertEqual(response["Content-Security-Policy"], settings.CONTENT_SECURITY_POLICY)
        self.assertIn("frame-ancestors 'none'", response["Content-Security-Policy"])
        self.assertIn("camera=()", response["Permissions-Policy"])
        self.assertEqual(response["X-Frame-Options"], "DENY")
