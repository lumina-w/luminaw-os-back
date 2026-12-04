from datetime import date, timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.test import TestCase
from procrastinate import testing
from procrastinate.contrib.django import app as procrastinate_app
from django_otp.plugins.otp_totp.models import TOTPDevice

from integrations.client import ProducerError
from integrations.models import ProductSource

from os_ui.models import AuditEvent, Client, CommercialRelationship, Opportunity, ProcessGuide, Product, PublishState, Service, ToolLink

User = get_user_model()


class InternalAPITests(TestCase):
    def setUp(self):
        self.pw = "Valid-Pass-" + "123456"
        self.product = Product.objects.create(
            name="TerraCore",
            description="Agroindustrial SaaS",
            state=PublishState.ACTIVE,
            is_public=True,
        )
        self.service = Service.objects.create(
            name="Custom Software",
            description="Tailored builds",
            scope="Discovery to Launch",
            state=PublishState.ACTIVE,
            is_public=True,
        )
        self.client_obj = Client.objects.create(
            name="Finca Norte",
            contact_name="Ana",
            email="ana@example.com",
        )
        self.opportunity = Opportunity.objects.create(
            party_name="Agro Sur",
            product=self.product,
            stage=Opportunity.Stage.PROPOSAL,
            next_action="Send proposal",
            follow_up_date=date.today() + timedelta(days=1),
        )

    def _make_user(self, username, group_name, verified=True):
        user = User.objects.create_user(username=username, email=f"{username}@example.com", password=self.pw, first_name="Alex", last_name="Rivera")
        group, _ = Group.objects.get_or_create(name=group_name)
        user.groups.add(group)
        if verified:
            device = TOTPDevice.objects.create(user=user, name="Auth", confirmed=True)
            self.client.force_login(user)
            session = self.client.session
            session["otp_device_id"] = device.persistent_id
            session.save()
        return user

    def test_product_refresh_is_admin_only(self):
        self._make_user("refresh_analyst", "os-analyst")
        ProductSource.objects.create(slug="terracore", name="TerraCore", product=self.product, enabled=True, base_url="https://example.test")
        connector = testing.InMemoryConnector()
        with procrastinate_app.replace_connector(connector):
            response = self.client.post(f"/api/v1/products/{self.product.pk}/refresh/")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(connector.jobs, {})

    def test_product_refresh_queues_one_job_and_never_calls_the_producer(self):
        self._make_user("refresh_admin", "os-admin")
        source = ProductSource.objects.create(slug="terracore", name="TerraCore", product=self.product, enabled=True, base_url="https://example.test")
        connector = testing.InMemoryConnector()
        with procrastinate_app.replace_connector(connector), patch("integrations.tasks.ProducerClient") as producer:
            first = self.client.post(f"/api/v1/products/{self.product.pk}/refresh/")
            second = self.client.post(f"/api/v1/products/{self.product.pk}/refresh/")
        self.assertEqual((first.status_code, second.status_code), (202, 202))
        self.assertTrue(second.json()["queued"])
        producer.assert_not_called()
        jobs = list(connector.jobs.values())
        self.assertEqual([(job["task_name"], job["args"]) for job in jobs], [("integrations.refresh_source", {"source_id": source.pk})])
        self.assertEqual(self.client.get(f"/api/v1/products/{self.product.pk}/").status_code, 200)

    def test_product_refresh_without_source_queues_nothing(self):
        self._make_user("refresh_admin_nosource", "os-admin")
        response = self.client.post(f"/api/v1/products/{self.product.pk}/refresh/")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["queued"])

    def test_deleting_a_product_with_opportunities_answers_409(self):
        self._make_user("delete_admin", "os-admin")
        Opportunity.objects.create(party_name="Pilot", product=self.product, follow_up_date=date.today())
        response = self.client.delete(f"/api/v1/products/{self.product.pk}/")
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json()["code"], "protected")
        self.assertTrue(Product.objects.filter(pk=self.product.pk).exists())

    def test_analyst_edits_and_deletes_a_tool_but_not_a_product(self):
        self._make_user("delete_analyst", "os-analyst")
        tool = ToolLink.objects.create(name="Sentry", url="https://sentry.io", purpose="Errors")
        response = self.client.patch(f"/api/v1/tools/{tool.pk}/", {"purpose": "Error tracking"}, content_type="application/json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.delete(f"/api/v1/tools/{tool.pk}/").status_code, 204)
        self.assertFalse(ToolLink.objects.filter(pk=tool.pk).exists())
        self.assertEqual(self.client.delete(f"/api/v1/products/{self.product.pk}/").status_code, 403)

    def test_auth_csrf_and_unauthenticated_me(self):
        csrf_res = self.client.get("/api/v1/auth/csrf/")
        self.assertEqual(csrf_res.status_code, 200)
        self.assertTrue(csrf_res.json()["csrfToken"])

        me_res = self.client.get("/api/v1/auth/me/")
        self.assertEqual(me_res.status_code, 200)
        self.assertFalse(me_res.json()["authenticated"])

    def test_login_mfa_required_returns_json_403_until_verified(self):
        user = self._make_user("mfa_user", "os-viewer", verified=False)
        login_res = self.client.post(
            "/api/v1/auth/login/",
            data={"email": user.email, "password": self.pw},
            content_type="application/json",
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertTrue(login_res.json()["authenticated"])
        self.assertFalse(login_res.json()["mfa_verified"])
        self.assertFalse(login_res.json()["mfa_enrolled"])

        # Protected API route returns JSON 403 (never 302 redirect) when MFA is not verified
        dash_res = self.client.get("/api/v1/dashboard/")
        self.assertEqual(dash_res.status_code, 403)
        self.assertEqual(dash_res.json()["code"], "mfa_required")

        # Enroll MFA via API
        setup_get = self.client.get("/api/v1/auth/mfa/setup/")
        self.assertEqual(setup_get.status_code, 200)
        self.assertIn("secret", setup_get.json())
        self.assertIn("<svg", setup_get.json()["qr_svg"])

        with patch.object(TOTPDevice, "verify_token", return_value=True):
            setup_post = self.client.post(
                "/api/v1/auth/mfa/setup/",
                data={"token": "123456"},
                content_type="application/json",
            )
        self.assertEqual(setup_post.status_code, 200)
        self.assertTrue(setup_post.json()["mfa_verified"])

        # Now dashboard succeeds
        dash_ok = self.client.get("/api/v1/dashboard/")
        self.assertEqual(dash_ok.status_code, 200)
        self.assertEqual(dash_ok.json()["kpis"]["active_products"], 1)

        # Auth POSTs were not logged as WRITE events
        self.assertFalse(AuditEvent.objects.filter(action=AuditEvent.Action.WRITE, path="/api/v1/auth/login/").exists())

    def test_login_requires_unique_email_and_never_accepts_username_alone(self):
        user = self._make_user("mail_user", "os-viewer", verified=False)
        endpoint = "/api/v1/auth/login/"
        for payload in (
            {"username": user.username, "password": self.pw},
            {"email": "invalid", "password": self.pw},
            {"email": user.email, "password": "incorrect"},
        ):
            self.assertEqual(self.client.post(endpoint, payload, content_type="application/json").status_code, 400)
        User.objects.create_user(username="duplicate", email=user.email.upper(), password=self.pw)
        self.assertEqual(self.client.post(endpoint, {"email": user.email, "password": self.pw}, content_type="application/json").status_code, 400)

    def test_viewer_read_only_and_no_integrations(self):
        self._make_user("viewer1", "os-viewer")
        for url in (
            "/api/v1/dashboard/",
            "/api/v1/products/",
            f"/api/v1/products/{self.product.pk}/",
            "/api/v1/services/",
            "/api/v1/clients/",
            "/api/v1/opportunities/",
            "/api/v1/tools/",
            "/api/v1/processes/",
            "/api/v1/public-catalog/",
        ):
            res = self.client.get(url)
            self.assertEqual(res.status_code, 200, f"Expected 200 on {url}")

        self.assertEqual(self.client.get("/api/v1/integrations/").status_code, 403)
        self.assertEqual(
            self.client.post(
                "/api/v1/clients/",
                data={"name": "Blocked", "contact_name": "B", "email": "b@example.com"},
                content_type="application/json",
            ).status_code,
            403,
        )

    def test_analyst_crm_and_processes_writes_and_catalog_blocked(self):
        self._make_user("analyst1", "os-analyst")

        # Blocked on catalog writes and integrations
        self.assertEqual(
            self.client.post(
                "/api/v1/products/",
                data={"name": "Nope", "description": "Blocked"},
                content_type="application/json",
            ).status_code,
            403,
        )
        self.assertEqual(self.client.get("/api/v1/integrations/").status_code, 403)

        # Allowed: link client to product
        rel_res = self.client.post(
            f"/api/v1/products/{self.product.pk}/clients/",
            data={"client": self.client_obj.pk, "terra_account_url": "https://terracoreapp.co/a/1"},
            content_type="application/json",
        )
        self.assertEqual(rel_res.status_code, 201)

        # Allowed: win opportunity transactionally
        win_res = self.client.post(
            f"/api/v1/opportunities/{self.opportunity.pk}/win/",
            data={
                "new_client_name": "Agro Sur SAS",
                "contact_name": "Carlos",
                "email": "carlos@agrosur.co",
            },
            content_type="application/json",
        )
        self.assertEqual(win_res.status_code, 200)
        self.assertEqual(win_res.json()["stage"], Opportunity.Stage.WON)
        self.assertTrue(CommercialRelationship.objects.filter(client__name="Agro Sur SAS", product=self.product).exists())

        # Allowed: create process guide with nested steps
        guide_res = self.client.post(
            "/api/v1/processes/",
            data={
                "title": "Onboarding Checklist",
                "when_to_use": "New enterprise client",
                "steps": [
                    {"position": 1, "content": "Create workspace", "requires_confirmation": False},
                    {"position": 2, "content": "Verify MFA", "requires_confirmation": True},
                ],
            },
            content_type="application/json",
        )
        self.assertEqual(guide_res.status_code, 201)
        self.assertEqual(ProcessGuide.objects.get(title="Onboarding Checklist").steps.count(), 2)

    def test_admin_catalog_writes_and_integrations_read(self):
        self._make_user("admin1", "os-admin")
        prod_res = self.client.post(
            "/api/v1/products/",
            data={"name": "OKroot", "description": "Nutrition app", "state": "active", "is_public": True},
            content_type="application/json",
        )
        self.assertEqual(prod_res.status_code, 201)
        self.assertEqual(prod_res.json()["slug"], "okroot")

        integ_res = self.client.get("/api/v1/integrations/")
        self.assertEqual(integ_res.status_code, 200)
        self.assertIn("sources", integ_res.json())
        self.assertIn("runs", integ_res.json())


class APIReferenceTests(TestCase):
    setUp = InternalAPITests.setUp
    _make_user = InternalAPITests._make_user

    def _developer(self, staff=True, verified=True):
        user = self._make_user("dev", "os-viewer", verified=verified)
        user.is_staff = staff
        user.save()
        return user

    def test_reference_is_for_verified_staff_only(self):
        for path in ("/api/v1/schema/", "/api/v1/docs/", "/api/v1/redoc/"):
            self.assertEqual(self.client.get(path).status_code, 403, path)
        self._developer(staff=False)
        for path in ("/api/v1/schema/", "/api/v1/docs/", "/api/v1/redoc/"):
            self.assertEqual(self.client.get(path).status_code, 403, path)

    def test_staff_without_mfa_is_refused(self):
        self.client.force_login(self._developer(verified=False))
        self.assertEqual(self.client.get("/api/v1/docs/").status_code, 403)

    def test_developer_reads_schema_and_swagger_from_own_origin(self):
        self._developer()
        schema = self.client.get("/api/v1/schema/?format=json")
        self.assertEqual(schema.status_code, 200)
        paths = schema.json()["paths"]
        self.assertIn("/api/v1/products/", paths)
        self.assertIn("/api/v1/auth/login/", paths)
        self.assertFalse([p for p in paths if not p.startswith("/api/v1/")], "only the panel API is documented")
        docs = self.client.get("/api/v1/docs/")
        self.assertEqual(docs.status_code, 200)
        self.assertNotIn("cdn.jsdelivr.net", docs.content.decode())
