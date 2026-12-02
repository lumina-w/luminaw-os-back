import os
import subprocess
import sys
import time
from datetime import date
from io import StringIO

from axes.models import AccessAttempt
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ImproperlyConfigured, ValidationError
from django.core.management import call_command
from django.test import TestCase
from django.urls import reverse
from django_otp import DEVICE_ID_SESSION_KEY
from django_otp.oath import TOTP
from django_otp.plugins.otp_totp.models import TOTPDevice

from config.environment import database_from_url

from .models import Client, CommercialRelationship, ExternalLink, Opportunity, ProcessGuide, ProcessStep, Product


def current_token(device):
    totp = TOTP(device.bin_key, device.step, device.t0, device.digits, device.drift)
    totp.time = time.time()
    return f"{totp.token():06d}"


def reset_throttle(device):
    """A wrong code makes django-otp wait before the next try; tests skip that wait."""
    device.refresh_from_db()
    device.throttle_reset()


def sign_in_verified(client, user):
    """Sign in as a user who already passed the second factor."""
    device = TOTPDevice.objects.filter(user=user, confirmed=True).first() or TOTPDevice.objects.create(user=user, name="Test app", confirmed=True)
    client.force_login(user)
    session = client.session
    session[DEVICE_ID_SESSION_KEY] = device.persistent_id
    session.save()
    return device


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
        sign_in_verified(self.client, self.user)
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
        sign_in_verified(self.client, self.user)
        response = self.client.get(reverse("guide-detail", args=[guide.pk]))
        self.assertContains(response, "Create the client record.")

    def test_profile_and_custom_product_link_are_readable_after_login(self):
        sign_in_verified(self.client, self.user)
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


class LoginProtectionTests(TestCase):
    password = "safe-password"

    def setUp(self):
        self.user = get_user_model().objects.create_user(username="analyst", password=self.password)

    def sign_in(self, password=None, next_url=None):
        data = {"username": "analyst", "password": password or self.password}
        if next_url is not None:
            data["next"] = next_url
        return self.client.post(reverse("login"), data)

    def test_login_ignores_an_external_next_url(self):
        response = self.sign_in(next_url="https://evil.example.test/steal")
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response["Location"], reverse("dashboard"))

    def test_login_keeps_a_local_next_url(self):
        response = self.sign_in(next_url=reverse("client-list"))
        self.assertEqual(response["Location"], reverse("client-list"))

    def test_login_page_carries_the_next_url_into_the_form(self):
        response = self.client.get(f"{reverse('login')}?next={reverse('client-list')}")
        self.assertContains(response, f'name="next" value="{reverse("client-list")}"')

    def test_password_alone_does_not_open_the_panel_and_sends_new_users_to_enrolment(self):
        self.sign_in()
        response = self.client.get(reverse("client-list"))
        self.assertRedirects(response, f"{reverse('mfa-setup')}?next=%2Fclients%2F", fetch_redirect_response=False)
        self.assertEqual(self.client.get(reverse("admin:index")).status_code, 302)

    def test_enrolment_confirms_the_device_and_opens_the_panel(self):
        self.sign_in()
        page = self.client.get(reverse("mfa-setup"))
        self.assertContains(page, '<svg width="100%" height="100%"')
        self.assertNotContains(page, "<?xml")
        device = TOTPDevice.objects.get(user=self.user, confirmed=False)
        self.assertContains(page, "data-mfa-secret")
        rejected = self.client.post(reverse("mfa-setup"), {"token": "000000"})
        self.assertContains(rejected, "That code is not valid")
        reset_throttle(device)
        response = self.client.post(reverse("mfa-setup"), {"token": current_token(device), "next": reverse("client-list")})
        self.assertRedirects(response, reverse("client-list"))
        device.refresh_from_db()
        self.assertTrue(device.confirmed)
        self.assertEqual(self.client.get(reverse("dashboard")).status_code, 200)

    def test_enrolled_user_must_enter_a_code_after_the_password(self):
        device = TOTPDevice.objects.create(user=self.user, name="Phone", confirmed=True)
        self.sign_in()
        response = self.client.get(reverse("dashboard"))
        self.assertRedirects(response, f"{reverse('mfa-verify')}?next=%2F", fetch_redirect_response=False)
        self.assertRedirects(self.client.get(reverse("mfa-setup")), f"{reverse('mfa-verify')}?next=%2F", fetch_redirect_response=False)
        self.assertContains(self.client.post(reverse("mfa-verify"), {"token": "123"}), "Enter the six digits")
        self.assertContains(self.client.post(reverse("mfa-verify"), {"token": "000000"}), "That code is not valid")
        reset_throttle(device)
        response = self.client.post(reverse("mfa-verify"), {"token": current_token(device), "next": "https://evil.example.test/"})
        self.assertRedirects(response, reverse("dashboard"))
        self.assertEqual(self.client.get(reverse("client-list")).status_code, 200)

    def test_repeated_wrong_passwords_lock_the_account(self):
        for _ in range(settings.AXES_FAILURE_LIMIT - 1):
            self.assertEqual(self.sign_in(password="wrong-password").status_code, 200)
        self.assertEqual(self.sign_in(password="wrong-password").status_code, 429)
        locked = self.sign_in()
        self.assertEqual(locked.status_code, 429)
        self.assertContains(locked, "Sign-in temporarily locked", status_code=429)
        self.assertFalse(self.client.session.get("_auth_user_id"))
        self.assertTrue(AccessAttempt.objects.filter(username="analyst").exists())

    def test_successful_login_resets_the_failure_count(self):
        self.sign_in(password="wrong-password")
        self.sign_in()
        self.assertFalse(AccessAttempt.objects.filter(username="analyst").exists())

    def test_reset_mfa_removes_devices_for_a_fresh_enrolment(self):
        TOTPDevice.objects.create(user=self.user, name="Lost phone", confirmed=True)
        output = StringIO()
        call_command("reset_mfa", "analyst", stdout=output)
        self.assertIn("Removed 1 authenticator device(s)", output.getvalue())
        self.assertFalse(TOTPDevice.objects.filter(user=self.user).exists())
