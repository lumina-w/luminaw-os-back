import os
import subprocess
import sys
import time
from datetime import date
from io import StringIO

from axes.models import AccessAttempt
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ImproperlyConfigured, ValidationError
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.urls import URLPattern, get_resolver, reverse
from django_otp import DEVICE_ID_SESSION_KEY
from django_otp.oath import TOTP
from django_otp.plugins.otp_totp.models import TOTPDevice

from config.environment import database_from_url

from os_ui.admin import AuditEventAdmin
from os_ui.models import AuditEvent, Client, CommercialRelationship, ExternalLink, Opportunity, ProcessGuide, ProcessStep, Product
from os_ui.roles import Role


def current_token(device):
    totp = TOTP(device.bin_key, device.step, device.t0, device.digits, device.drift)
    totp.time = time.time()
    return f"{totp.token():06d}"


def reset_throttle(device):
    """A wrong code makes django-otp wait before the next try; tests skip that wait."""
    device.refresh_from_db()
    device.throttle_reset()


def make_user(username, group=None, password="safe-password", **extra):
    user = get_user_model().objects.create_user(username=username, password=password, **extra)
    if group:
        user.groups.add(Group.objects.get(name=group))
    return user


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
        self.user = make_user("owner", "os-owner")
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
    clean_env = {key: value for key, value in os.environ.items() if not key.startswith("DJANGO_") and key not in {"DATABASE_URL", "APP_ENV"}}
    clean_env.update(env)
    return subprocess.run([sys.executable, "-c", "import config.settings"], cwd=settings.BASE_DIR, env=clean_env, capture_output=True, text=True, timeout=60)


class SettingsHardeningTests(TestCase):
    def test_missing_or_unknown_app_env_stops_the_app(self):
        for env in ({}, {"APP_ENV": "staging"}):
            result = load_settings_in_subprocess(env)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("APP_ENV must be local, dev, stg or prod", result.stderr)

    def test_prod_requires_a_secret_key(self):
        result = load_settings_in_subprocess({"APP_ENV": "prod"})
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("DJANGO_SECRET_KEY is required", result.stderr)

    def test_stg_requires_a_database_url(self):
        result = load_settings_in_subprocess({"APP_ENV": "stg", "DJANGO_SECRET_KEY": "x" * 60})
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("DATABASE_URL is required", result.stderr)

    def test_prod_settings_load_with_secret_and_database(self):
        result = load_settings_in_subprocess({"APP_ENV": "prod", "DJANGO_SECRET_KEY": "x" * 60, "DATABASE_URL": "postgresql://os@db.example.test/os"})
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_debug_follows_app_env(self):
        for app_env, debug in (("local", "True"), ("dev", "True"), ("prod", "False")):
            env = {"APP_ENV": app_env, "DJANGO_SECRET_KEY": "x" * 60, "DATABASE_URL": "postgresql://os@db.example.test/os"}
            clean_env = {key: value for key, value in os.environ.items() if not key.startswith("DJANGO_") and key not in {"DATABASE_URL", "APP_ENV"}}
            clean_env.update(env)
            result = subprocess.run([sys.executable, "-c", "import config.settings as s; print(s.DEBUG)"], cwd=settings.BASE_DIR, env=clean_env, capture_output=True, text=True, timeout=60)
            self.assertEqual(result.stdout.strip(), debug, result.stderr)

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
        self.user = make_user("analyst", "os-owner", password=self.password)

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


class RoleAndAuditTests(TestCase):
    client_payload = {"name": "Acme", "contact_name": "Ada", "email": "ada@acme.example.test", "phone": "", "notes": ""}

    def setUp(self):
        self.product = Product.objects.create(name="Mikairo", product_type="web_application", description="Test product", state="active")

    def as_role(self, group):
        user = make_user(f"user-{group or 'none'}", group)
        sign_in_verified(self.client, user)
        return user

    def test_every_panel_view_declares_a_role(self):
        open_views = {"login", "logout", "mfa-setup", "mfa-verify", "health"}
        missing = []
        for pattern in get_resolver().url_patterns:
            if not isinstance(pattern, URLPattern) or pattern.name in open_views:
                continue
            if getattr(pattern.callback, "is_public_api", False):
                self.assertTrue(str(pattern.pattern).startswith("api/public/v1/"), f"Unexpected public API route: {pattern.pattern}")
                continue
            if not isinstance(getattr(pattern.callback, "required_role", None), Role):
                missing.append(pattern.name)
        self.assertEqual(missing, [])

    def test_grouped_sidebar_tabbed_product_detail_and_public_catalog(self):
        self.as_role("os-owner")
        self.product.is_public = True
        self.product.save()
        dashboard = self.client.get(reverse("dashboard"))
        for heading in ("Overview", "Portfolio", "Commercial", "Operations"):
            self.assertContains(dashboard, heading)
        self.assertNotContains(dashboard, "Component catalog")
        self.assertEqual(self.client.get("/catalog/").status_code, 404)
        self.assertContains(dashboard, "data-theme-toggle")
        self.assertContains(dashboard, "data-profile-toggle")
        self.assertContains(dashboard, reverse("set_language"))
        for tab in ("overview", "metrics", "clients", "links", "public"):
            resp = self.client.get(f"{reverse('product-detail', args=[self.product.pk])}?tab={tab}")
            self.assertEqual(resp.status_code, 200)
        catalog = self.client.get(reverse("public-catalog"))
        self.assertEqual(catalog.status_code, 200)
        self.assertContains(catalog, self.product.name)

    def test_language_toggle_switches_ui_between_english_and_spanish_and_profile_holds_signout(self):
        self.as_role("os-owner")
        profile_en = self.client.get(reverse("profile"))
        self.assertContains(profile_en, reverse("logout"))
        self.assertContains(profile_en, "Sign out")
        response = self.client.post(reverse("set_language"), {"language": "es", "next": reverse("dashboard")}, follow=True)
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Portafolio")
        self.assertContains(response, "Catálogo público")
        self.assertContains(response, "Cerrar sesión")
        self.assertContains(response, '<input type="hidden" name="language" value="en">', html=True)
        response_en = self.client.post(reverse("set_language"), {"language": "en", "next": reverse("dashboard")}, follow=True)
        self.assertEqual(response_en.status_code, 200)
        self.assertContains(response_en, "Portfolio")
        self.assertContains(response_en, "Sign out")
        self.assertContains(response_en, '<input type="hidden" name="language" value="es">', html=True)

    def test_metrics_tab_shows_the_latest_daily_activity(self):
        from integrations.models import ActivityDaily, ProductSource
        source = ProductSource.objects.create(slug="mikairo", name="Mikairo", product=self.product, base_url="http://mikairo-production-nginx:8081/internal/commercial/v1", capabilities=["accounts", "events", "activity"])
        ActivityDaily.objects.create(source=source, date=date(2026, 12, 2), registered_users=9, new_users=1, active_users_1d=3, active_users_7d=5, active_users_30d=7, active_accounts_30d=6)
        self.as_role("os-owner")
        resp = self.client.get(f"{reverse('product-detail', args=[self.product.pk])}?tab=metrics")
        self.assertContains(resp, "3 active today, 6 in 30 days")

    def test_user_without_a_role_is_refused_and_the_refusal_is_recorded(self):
        user = self.as_role(None)
        self.assertEqual(self.client.get(reverse("dashboard")).status_code, 403)
        event = AuditEvent.objects.get(action=AuditEvent.Action.DENIED)
        self.assertEqual((event.user, event.path, event.status_code), (user, reverse("dashboard"), 403))

    def test_the_frozen_panel_refuses_every_collaborator_role(self):
        for group in ("os-development", "os-commercial", "os-read-only"):
            with self.subTest(group=group):
                user = self.as_role(group)
                self.assertEqual(self.client.get(reverse("client-list")).status_code, 403)
                self.assertEqual(self.client.post(reverse("client-create"), self.client_payload).status_code, 403)
                self.assertEqual(self.client.get(reverse("product-detail", args=[self.product.pk])).status_code, 403)
        self.assertFalse(Client.objects.exists())
        self.assertTrue(AuditEvent.objects.filter(action=AuditEvent.Action.DENIED, user=user).exists())

    def test_owner_sees_every_control_and_writes_are_audited(self):
        user = self.as_role("os-owner")
        product = self.client.get(reverse("product-detail", args=[self.product.pk]))
        for name in ("product-edit", "product-link-create", "product-add-client"):
            self.assertContains(product, reverse(name, args=[self.product.pk]))
        self.assertContains(product, reverse("integration-status"))
        self.assertRedirects(self.client.post(reverse("client-create"), self.client_payload), reverse("client-list"))
        write = AuditEvent.objects.get(action=AuditEvent.Action.WRITE)
        self.assertEqual((write.user, write.method, write.path, write.status_code), (user, "POST", reverse("client-create"), 302))

    def test_owner_group_and_superusers_edit_the_catalogue(self):
        self.as_role("os-owner")
        self.assertEqual(self.client.get(reverse("product-create")).status_code, 200)
        superuser = get_user_model().objects.create_superuser(username="root", password="safe-password")
        sign_in_verified(self.client, superuser)
        self.assertEqual(self.client.get(reverse("service-create")).status_code, 200)
        self.assertContains(self.client.get(reverse("profile")), "Admin")

    def test_sign_in_events_are_recorded_without_counting_the_login_post_as_a_write(self):
        make_user("ana", "os-owner")
        self.client.post(reverse("login"), {"username": "ana", "password": "wrong-password"})
        self.client.post(reverse("login"), {"username": "ana", "password": "safe-password"})
        self.client.post(reverse("logout"))
        actions = list(AuditEvent.objects.order_by("created_at", "pk").values_list("action", "username"))
        self.assertEqual(actions, [("login_failed", "ana"), ("login", "ana"), ("logout", "ana")])

    def test_audit_events_are_read_only_in_admin(self):
        model_admin = AuditEventAdmin(AuditEvent, None)
        self.assertFalse(model_admin.has_add_permission(None))
        self.assertFalse(model_admin.has_change_permission(None))
        self.assertFalse(model_admin.has_delete_permission(None))

    def test_purge_keeps_a_year_of_audit_events(self):
        from datetime import timedelta

        from django.core.management.base import CommandError
        from django.utils import timezone

        old = AuditEvent.objects.create(username="old", action=AuditEvent.Action.LOGIN)
        recent = AuditEvent.objects.create(username="recent", action=AuditEvent.Action.LOGIN)
        AuditEvent.objects.filter(pk=old.pk).update(created_at=timezone.now() - timedelta(days=366))
        AuditEvent.objects.filter(pk=recent.pk).update(created_at=timezone.now() - timedelta(days=364))

        call_command("purge_audit_events", stdout=StringIO())

        self.assertEqual(list(AuditEvent.objects.values_list("username", flat=True)), ["recent"])
        with self.assertRaises(CommandError):
            call_command("purge_audit_events", "--days", "30", stdout=StringIO())


class PortfolioSeedTests(TestCase):
    def test_seed_includes_every_integrated_product_and_is_idempotent(self):
        call_command("load_portfolio_data", stdout=StringIO())
        call_command("load_portfolio_data", stdout=StringIO())
        for name in ("TerraCore", "OKroot", "Mikairo"):
            self.assertEqual(Product.objects.filter(name=name).count(), 1, name)
        self.assertFalse(Product.objects.filter(name__in=["NullBreach", "Wavival portfolio"]).exists())
        mikairo = Product.objects.get(name="Mikairo")
        self.assertEqual(mikairo.state, "active")
        self.assertFalse(mikairo.external_links.exists())


class LocalSeedTests(TestCase):
    SEED_ENV = {"SEED_OWNER_EMAIL": "owner@example.test", "SEED_OWNER_PASSWORD": "Seed-Passw0rd-local", "SEED_OWNER_TOTP_KEY": "JBSWY3DPEHPK3PXP"}

    def test_seed_creates_an_owner_with_a_confirmed_authenticator_and_is_idempotent(self):
        from unittest import mock

        from django.contrib.auth import get_user_model
        from django.core.management import call_command
        from django_otp.plugins.otp_totp.models import TOTPDevice

        with mock.patch.dict(os.environ, self.SEED_ENV), override_settings(APP_ENV="local"):
            call_command("seed", stdout=StringIO())
            call_command("seed", stdout=StringIO())
        owner = get_user_model().objects.get(username="owner")
        self.assertTrue(owner.is_superuser)
        self.assertTrue(owner.check_password("Seed-Passw0rd-local"))
        self.assertTrue(owner.groups.filter(name="os-owner").exists())
        device = TOTPDevice.objects.get(user=owner)
        self.assertTrue(device.confirmed)
        self.assertEqual(device.key, "48656c6c6f21deadbeef")
        self.assertTrue(Product.objects.exists())

    def test_seed_without_a_key_leaves_authenticator_enrollment_to_the_owner(self):
        from unittest import mock

        from django.core.management import call_command
        from django_otp.plugins.otp_totp.models import TOTPDevice

        env = {**self.SEED_ENV, "SEED_OWNER_TOTP_KEY": ""}
        with mock.patch.dict(os.environ, env), override_settings(APP_ENV="local"):
            call_command("seed", stdout=StringIO())
            owner = get_user_model().objects.get(username="owner")
            own = TOTPDevice.objects.create(user=owner, name="Authenticator app", confirmed=True)
            call_command("seed", stdout=StringIO())
        self.assertEqual(list(TOTPDevice.objects.filter(user=owner)), [own])

    def test_seed_creates_the_office_agents(self):
        from unittest import mock

        from django.core.management import call_command

        from governance.models import Agent

        with mock.patch.dict(os.environ, self.SEED_ENV), override_settings(APP_ENV="local"):
            call_command("seed", stdout=StringIO())
            call_command("seed", stdout=StringIO())
        self.assertTrue(Agent.objects.filter(name="Orchestrator").exists())

    def test_seed_refuses_stg_and_prod(self):
        from django.core.management import call_command
        from django.core.management.base import CommandError

        for app_env in ("stg", "prod"):
            with override_settings(APP_ENV=app_env), self.assertRaises(CommandError):
                call_command("seed", stdout=StringIO())


class JsonLogTests(TestCase):
    def test_log_lines_are_json_with_env_version_and_request_id(self):
        import json
        import logging

        from config.observability import JsonFormatter, _request_id

        token = _request_id.set("abc123")
        try:
            line = JsonFormatter().format(logging.LogRecord("os", logging.INFO, __file__, 1, "hello %s", ("world",), None))
        finally:
            _request_id.reset(token)
        entry = json.loads(line)
        self.assertEqual(entry["message"], "hello world")
        self.assertEqual(entry["request_id"], "abc123")
        self.assertIn("env", entry)
        self.assertIn("version", entry)

    def test_responses_echo_a_request_id(self):
        response = self.client.get("/api/v1/health/", HTTP_X_REQUEST_ID="edge-1")
        self.assertEqual(response["X-Request-ID"], "edge-1")
        self.assertTrue(self.client.get("/api/v1/health/")["X-Request-ID"])
