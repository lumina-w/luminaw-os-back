from datetime import date, timedelta
from uuid import uuid4
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.test import TestCase
from django.utils import timezone
from procrastinate import testing
from procrastinate.contrib.django import app as procrastinate_app
from django_otp.plugins.otp_totp.models import TOTPDevice

from governance.models import Agent, AgentToken, Approval, ChangeRecord, Invitation, Membership, SignInSession
from integrations.client import ProducerError
from integrations.models import ProductSource

from os_ui.models import AuditEvent, Client, CommercialRelationship, Lead, Opportunity, ProcessGuide, Product, PublishState, Service, ToolLink

User = get_user_model()


class APITestCaseBase(TestCase):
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

    def _make_user(self, username, group_name, verified=True, products=None, sections=None, can_request=False):
        user = User.objects.create_user(username=username, email=f"{username}@example.com", password=self.pw, first_name="Alex", last_name="Rivera")
        group, _ = Group.objects.get_or_create(name=group_name)
        user.groups.add(group)
        if group_name != "os-owner":
            membership = Membership.objects.create(
                user=user, sections=sections if sections is not None else ["catalog", "technical", "commercial"], can_request_changes=can_request
            )
            membership.products.set(products if products is not None else Product.objects.all())
        if verified:
            device = TOTPDevice.objects.create(user=user, name="Auth", confirmed=True)
            self.client.force_login(user)
            session = self.client.session
            session["otp_device_id"] = device.persistent_id
            session.save()
        return user


class InternalAPITests(APITestCaseBase):
    def test_lead_conversion_requires_qualification_and_is_idempotent(self):
        self._make_user("lead_owner", "os-owner")
        lead = Lead.objects.create(submission_id=uuid4(), name="Example", email="example@example.test", product=self.product, form_type="waitlist", source="/", locale="es", consent_at=timezone.now(), consent_version="v1")
        url = f"/api/v1/leads/{lead.pk}/convert/"
        payload = {"client": self.client_obj.pk, "next_action": "Follow up", "follow_up_date": date.today().isoformat()}
        self.assertEqual(self.client.post(url, payload, content_type="application/json").status_code, 409)
        self.assertEqual(self.client.post(f"/api/v1/leads/{lead.pk}/qualify/", {"stage": "qualified"}, content_type="application/json").status_code, 200)
        self.assertEqual(self.client.post(url, payload, content_type="application/json").status_code, 200)
        self.assertEqual(self.client.post(url, payload, content_type="application/json").status_code, 409)
        lead.refresh_from_db()
        self.assertEqual(lead.opportunity.stage, Opportunity.Stage.NEW)
        self.assertEqual(lead.client, self.client_obj)
        self.assertEqual(Client.objects.count(), 1)

    def test_lead_visibility_and_mutation_follow_permissions(self):
        lead = Lead.objects.create(submission_id=uuid4(), name="Example", email="example@example.test", product=self.product, form_type="waitlist", source="/", locale="es", consent_at=timezone.now(), consent_version="v1")
        self.assertIn(self.client.get("/api/v1/leads/").status_code, (401, 403))
        self._make_user("lead_reader", "os-read-only", products=[])
        self.assertEqual(self.client.get("/api/v1/leads/").json(), [])
        self.assertEqual(self.client.post(f"/api/v1/leads/{lead.pk}/qualify/", {"stage": "qualified"}, content_type="application/json").status_code, 403)

    def test_product_refresh_is_owner_only(self):
        self._make_user("refresh_reader", "os-read-only")
        ProductSource.objects.create(slug="terracore", name="TerraCore", product=self.product, enabled=True, base_url="https://example.test")
        connector = testing.InMemoryConnector()
        with procrastinate_app.replace_connector(connector):
            response = self.client.post(f"/api/v1/products/{self.product.pk}/refresh/")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(connector.jobs, {})

    def test_product_refresh_queues_one_job_and_never_calls_the_producer(self):
        self._make_user("refresh_admin", "os-owner")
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
        self._make_user("refresh_admin_nosource", "os-owner")
        response = self.client.post(f"/api/v1/products/{self.product.pk}/refresh/")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["queued"])

    def test_deleting_a_product_with_opportunities_answers_409(self):
        self._make_user("delete_admin", "os-owner")
        Opportunity.objects.create(party_name="Pilot", product=self.product, follow_up_date=date.today())
        response = self.client.delete(f"/api/v1/products/{self.product.pk}/")
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json()["code"], "protected")
        self.assertTrue(Product.objects.filter(pk=self.product.pk).exists())

    def test_owner_edits_and_deletes_a_tool(self):
        self._make_user("delete_owner", "os-owner")
        tool = ToolLink.objects.create(name="Sentry", url="https://sentry.io", purpose="Errors")
        response = self.client.patch(f"/api/v1/tools/{tool.pk}/", {"purpose": "Error tracking"}, content_type="application/json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.delete(f"/api/v1/tools/{tool.pk}/").status_code, 204)
        self.assertFalse(ToolLink.objects.filter(pk=tool.pk).exists())

    def test_collaborators_cannot_write_until_approval_requests_exist(self):
        tool = ToolLink.objects.create(name="Sentry", url="https://sentry.io", purpose="Errors")
        for group in ("os-development", "os-commercial", "os-read-only"):
            with self.subTest(group=group):
                self._make_user(f"writer-{group}", group)
                self.assertEqual(self.client.patch(f"/api/v1/tools/{tool.pk}/", {"purpose": "x"}, content_type="application/json").status_code, 403)
                self.assertEqual(self.client.delete(f"/api/v1/products/{self.product.pk}/").status_code, 403)
                self.assertEqual(self.client.post(f"/api/v1/opportunities/{self.opportunity.pk}/win/", {"new_client_name": "X"}, content_type="application/json").status_code, 403)
        self.assertTrue(ToolLink.objects.filter(pk=tool.pk, purpose="Errors").exists())

    def test_auth_csrf_and_unauthenticated_me(self):
        csrf_res = self.client.get("/api/v1/auth/csrf/")
        self.assertEqual(csrf_res.status_code, 200)
        self.assertTrue(csrf_res.json()["csrfToken"])

        me_res = self.client.get("/api/v1/auth/me/")
        self.assertEqual(me_res.status_code, 200)
        self.assertFalse(me_res.json()["authenticated"])

    def test_login_mfa_required_returns_json_403_until_verified(self):
        user = self._make_user("mfa_user", "os-read-only", verified=False)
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
        user = self._make_user("mail_user", "os-read-only", verified=False)
        endpoint = "/api/v1/auth/login/"
        for payload in (
            {"username": user.username, "password": self.pw},
            {"email": "invalid", "password": self.pw},
            {"email": user.email, "password": "incorrect"},
        ):
            self.assertEqual(self.client.post(endpoint, payload, content_type="application/json").status_code, 400)
        User.objects.create_user(username="duplicate", email=user.email.upper(), password=self.pw)
        self.assertEqual(self.client.post(endpoint, {"email": user.email, "password": self.pw}, content_type="application/json").status_code, 400)

    def test_read_only_with_every_section_reads_but_cannot_write(self):
        self._make_user("viewer1", "os-read-only")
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

    def test_owner_crm_and_process_writes(self):
        self._make_user("owner-crm", "os-owner")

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

    def test_owner_catalog_writes_and_integrations_read(self):
        self._make_user("admin1", "os-owner")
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


class GovernanceScopeTests(APITestCaseBase):
    """Collaborators see only their products and sections (api/docs/roles-and-permissions.md)."""

    def setUp(self):
        super().setUp()
        CommercialRelationship.objects.create(client=self.client_obj, product=self.product)
        self.other = Product.objects.create(name="OKroot", description="Nutrition")
        self.other_client = Client.objects.create(name="Hidden SAS", contact_name="H", email="h@example.com")
        CommercialRelationship.objects.create(client=self.other_client, product=self.other)
        Opportunity.objects.create(party_name="Hidden deal", product=self.other, follow_up_date=date.today())
        ToolLink.objects.create(name="Other tool", url="https://other.example", purpose="x", product=self.other)
        ToolLink.objects.create(name="Shared tool", url="https://shared.example", purpose="x")

    def names(self, url, key="name"):
        return sorted(item[key] for item in self.client.get(url).json())

    def test_development_sees_assigned_products_and_technical_sections_only(self):
        self._make_user("dev1", "os-development", products=[self.product], sections=["catalog", "technical"])
        self.assertEqual(self.names("/api/v1/products/"), [self.product.name])
        self.assertEqual(self.client.get(f"/api/v1/products/{self.other.pk}/").status_code, 404)
        self.assertEqual(self.names("/api/v1/tools/"), ["Shared tool"])
        self.assertEqual(self.client.get("/api/v1/clients/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/opportunities/").status_code, 403)
        detail = self.client.get(f"/api/v1/products/{self.product.pk}/").json()
        self.assertNotIn("clients", detail)
        self.assertNotIn("client_count", detail)
        self.assertIsNone(detail["snapshot"])
        dashboard = self.client.get("/api/v1/dashboard/").json()
        self.assertEqual((dashboard["kpis"]["open_opportunities"], dashboard["kpis"]["total_clients"]), (0, 0))
        self.assertEqual(self.client.get("/api/v1/integrations/").status_code, 403)

    def test_commercial_sees_clients_and_opportunities_of_assigned_products_only(self):
        self._make_user("sales1", "os-commercial", products=[self.product], sections=["catalog", "commercial"])
        self.assertEqual(self.names("/api/v1/clients/"), [self.client_obj.name])
        self.assertEqual(self.names("/api/v1/opportunities/", key="party_name"), ["Agro Sur"])
        self.assertEqual(self.client.get("/api/v1/tools/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/dashboard/").json()["kpis"]["open_opportunities"], 1)

    def test_sections_outside_the_role_are_never_granted(self):
        user = self._make_user("sales2", "os-commercial", products=[self.product], sections=["catalog", "technical"])
        self.assertEqual(self.client.get("/api/v1/tools/").status_code, 403)
        from django.core.exceptions import ValidationError

        with self.assertRaises(ValidationError):
            user.os_membership.full_clean()

    def test_collaborator_without_membership_sees_nothing(self):
        user = self._make_user("bare", "os-read-only")
        user.os_membership.delete()
        self.assertEqual(self.client.get("/api/v1/products/").status_code, 403)

    def test_me_reports_role_sections_and_products(self):
        self._make_user("dev2", "os-development", products=[self.product], sections=["catalog", "technical"])
        user = self.client.get("/api/v1/auth/me/").json()["user"]
        self.assertEqual(user["role"], "development")
        self.assertEqual(user["sections"], ["catalog", "technical"])
        self.assertEqual(user["product_ids"], [self.product.pk])
        self.assertFalse(user["permissions"]["can_edit_crm"])


class APIReferenceTests(APITestCaseBase):
    def _developer(self, staff=True, verified=True):
        user = self._make_user("dev", "os-read-only", verified=verified)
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


class ApprovalFlowTests(APITestCaseBase):
    """Development and Commercial writes wait for the owner (api/docs/roles-and-permissions.md, Change approval)."""

    def setUp(self):
        super().setUp()
        CommercialRelationship.objects.create(client=self.client_obj, product=self.product)
        self.other = Product.objects.create(name="OKroot", description="Nutrition")
        self.tool = ToolLink.objects.create(name="Sentry", url="https://sentry.io", purpose="Errors", product=self.product)

    def developer(self, **kwargs):
        return self._make_user("dev-req", "os-development", products=[self.product], sections=["catalog", "technical"], can_request=True, **kwargs)

    def owner(self):
        return self._make_user("owner-dec", "os-owner")

    def test_a_request_waits_and_applies_only_after_approval(self):
        developer = self.developer()
        response = self.client.patch(f"/api/v1/tools/{self.tool.pk}/", {"purpose": "Error tracking"}, content_type="application/json")
        self.assertEqual(response.status_code, 202)
        body = response.json()
        self.assertEqual((body["status"], body["action"], body["resource"]), ("pending", "update", "tools"))
        self.assertEqual(body["before"]["purpose"], "Errors")
        self.tool.refresh_from_db()
        self.assertEqual(self.tool.purpose, "Errors")
        self.assertEqual([a["id"] for a in self.client.get("/api/v1/approvals/").json()], [body["id"]])
        self.assertEqual(self.client.post(f"/api/v1/approvals/{body['id']}/approve/", {}, content_type="application/json").status_code, 403)

        owner = self.owner()
        decided = self.client.post(f"/api/v1/approvals/{body['id']}/approve/", {"note": "ok"}, content_type="application/json")
        self.assertEqual(decided.status_code, 200)
        self.assertEqual((decided.json()["status"], decided.json()["decided_by"]), ("approved", owner.pk))
        self.tool.refresh_from_db()
        self.assertEqual(self.tool.purpose, "Error tracking")
        self.assertEqual(Approval.objects.get().requested_by, developer)
        self.assertEqual(self.client.post(f"/api/v1/approvals/{body['id']}/reject/", {}, content_type="application/json").status_code, 409)

    def test_create_and_delete_requests(self):
        self.developer()
        created = self.client.post("/api/v1/tools/", {"name": "Grafana", "url": "https://grafana.example", "purpose": "Dashboards", "product": self.product.pk}, content_type="application/json")
        deleted = self.client.delete(f"/api/v1/tools/{self.tool.pk}/")
        self.assertEqual((created.status_code, deleted.status_code), (202, 202))
        self.assertFalse(ToolLink.objects.filter(name="Grafana").exists())
        self.owner()
        self.client.post(f"/api/v1/approvals/{created.json()['id']}/approve/", {}, content_type="application/json")
        self.client.post(f"/api/v1/approvals/{deleted.json()['id']}/approve/", {}, content_type="application/json")
        self.assertEqual(list(ToolLink.objects.values_list("name", flat=True)), ["Grafana"])
        self.assertEqual(Approval.objects.get(pk=created.json()["id"]).applied_object_id, ToolLink.objects.get().pk)

    def test_rejected_request_changes_nothing(self):
        self.developer()
        pk = self.client.delete(f"/api/v1/tools/{self.tool.pk}/").json()["id"]
        self.owner()
        response = self.client.post(f"/api/v1/approvals/{pk}/reject/", {"note": "Still in use"}, content_type="application/json")
        self.assertEqual((response.json()["status"], response.json()["decision_note"]), ("rejected", "Still in use"))
        self.assertTrue(ToolLink.objects.filter(pk=self.tool.pk).exists())

    def test_invalid_or_out_of_scope_requests_are_refused(self):
        self.developer()
        self.assertEqual(self.client.post("/api/v1/tools/", {"name": "No url"}, content_type="application/json").status_code, 400)
        self.assertEqual(
            self.client.post("/api/v1/tools/", {"name": "Other", "url": "https://o.example", "purpose": "x", "product": self.other.pk}, content_type="application/json").status_code,
            403,
        )
        self.assertEqual(self.client.patch(f"/api/v1/products/{self.product.pk}/", {"name": "X"}, content_type="application/json").status_code, 403)
        self.assertFalse(Approval.objects.exists())

    def test_only_enabled_roles_in_their_sections_may_request(self):
        self._make_user("dev-no", "os-development", products=[self.product], sections=["catalog", "technical"])
        self.assertEqual(self.client.delete(f"/api/v1/tools/{self.tool.pk}/").status_code, 403)
        self._make_user("sales-req", "os-commercial", products=[self.product], sections=["catalog", "commercial"], can_request=True)
        self.assertEqual(self.client.patch(f"/api/v1/clients/{self.client_obj.pk}/", {"notes": "VIP"}, content_type="application/json").status_code, 202)
        self.assertEqual(self.client.post(f"/api/v1/opportunities/{self.opportunity.pk}/win/", {"new_client_name": "X"}, content_type="application/json").status_code, 403)
        user = self._make_user("ro-req", "os-read-only", can_request=True)
        self.assertEqual(self.client.delete(f"/api/v1/tools/{self.tool.pk}/").status_code, 403)
        from django.core.exceptions import ValidationError

        with self.assertRaises(ValidationError):
            user.os_membership.full_clean()

    def test_a_request_whose_record_is_gone_stays_pending(self):
        self._make_user("sales-del", "os-commercial", products=[self.product], sections=["catalog", "commercial"], can_request=True)
        pk = self.client.delete(f"/api/v1/opportunities/{self.opportunity.pk}/").json()["id"]
        self.opportunity.delete()
        self.owner()
        response = self.client.post(f"/api/v1/approvals/{pk}/approve/", {}, content_type="application/json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Approval.objects.get(pk=pk).status, "pending")


class InvitationFlowTests(APITestCaseBase):
    """Invite, enrol, wait for the owner, and the owner's account controls (api/docs/roles-and-permissions.md)."""

    strong_password = "Correct-Horse-" + "Battery-42"

    def invite(self, **overrides):
        self.owner = self._make_user("owner-inv", "os-owner")
        payload = {"email": "Dana@Example.com", "role": "development", "products": [self.product.pk], "sections": ["catalog", "technical"], "can_request_changes": True}
        payload.update(overrides)
        return self.client.post("/api/v1/invitations/", payload, content_type="application/json", HTTP_ORIGIN="http://localhost:5173")

    def token_of(self, response):
        return response.json()["invite_url"].rsplit("/", 1)[1]

    def accept(self, token, password=None):
        self.client.logout()
        return self.client.post(
            f"/api/v1/auth/invitations/{token}/",
            {"first_name": "Dana", "last_name": "Dev", "password": password or self.strong_password},
            content_type="application/json",
        )

    def test_owner_invites_with_a_single_use_link_and_qr(self):
        with self.settings(CSRF_TRUSTED_ORIGINS=["http://localhost:5173"]):
            response = self.invite()
        self.assertEqual(response.status_code, 201)
        body = response.json()
        self.assertTrue(body["invite_url"].startswith("http://localhost:5173/invite/"))
        self.assertIn("<svg", body["qr_svg"])
        self.assertEqual((body["email"], body["state"]), ("dana@example.com", "pending"))
        token = self.token_of(response)
        self.assertFalse(Invitation.objects.filter(token_hash=token).exists(), "only the hash is stored")
        self.assertNotIn("invite_url", self.client.get("/api/v1/invitations/").json()[0])

    def test_accepting_creates_a_pending_account_that_sees_nothing_until_approved(self):
        token = self.token_of(self.invite())
        self.assertEqual(self.client.get(f"/api/v1/auth/invitations/{token}/").json()["email"], "dana@example.com")
        accepted = self.accept(token)
        self.assertEqual(accepted.status_code, 201)
        self.assertEqual(accepted.json()["user"]["account_status"], "pending")
        dana = User.objects.get(email="ddev@luminaw.co")
        self.assertEqual(dana.username, "ddev", "the company identity follows from the name, not the invited address")
        self.assertEqual(self.accept(token).status_code, 404, "single use")

        device = TOTPDevice.objects.create(user=dana, name="Auth", confirmed=True)
        self.client.force_login(dana)
        session = self.client.session
        session["otp_device_id"] = device.persistent_id
        session.save()
        self.assertEqual(self.client.get("/api/v1/tools/").status_code, 403)

        self.client.force_login(self.owner)
        session = self.client.session
        session["otp_device_id"] = TOTPDevice.objects.get(user=self.owner).persistent_id
        session.save()
        approved = self.client.post(f"/api/v1/people/{dana.pk}/approve/", {}, content_type="application/json")
        self.assertEqual(approved.json()["status"], "active")
        self.assertEqual(approved.json()["products"], [self.product.pk])
        self.assertTrue(dana.os_membership.can_request_changes)
        self.assertEqual(Invitation.objects.get().state, "accepted")

    def test_the_owner_renames_a_collaborator_and_the_company_identity_follows(self):
        dana_token = self.token_of(self.invite())
        self.accept(dana_token)
        self.client.force_login(self.owner)
        session = self.client.session
        session["otp_device_id"] = TOTPDevice.objects.get(user=self.owner).persistent_id
        session.save()
        User.objects.create_user(username="vramirez", email="vramirez@luminaw.co", password=self.pw)
        dana = User.objects.get(username="ddev")
        response = self.client.patch(
            f"/api/v1/people/{dana.pk}/", {"first_name": "Valeria", "last_name": "Ramírez Gómez"}, content_type="application/json"
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual((body["username"], body["email"]), ("vramirez2", "vramirez2@luminaw.co"))
        self.assertEqual((body["first_name"], body["last_name"]), ("Valeria", "Ramírez Gómez"))
        self.assertEqual(self.client.patch(f"/api/v1/people/{dana.pk}/", {"last_name": "!!"}, content_type="application/json").status_code, 400)

    def test_weak_passwords_revoked_and_expired_invitations_are_refused(self):
        response = self.invite()
        token = self.token_of(response)
        self.assertEqual(self.accept(token, password="short").status_code, 400)
        self.client.force_login(self.owner)
        session = self.client.session
        session["otp_device_id"] = TOTPDevice.objects.get(user=self.owner).persistent_id
        session.save()
        self.assertEqual(self.client.post(f"/api/v1/invitations/{response.json()['id']}/revoke/", {}, content_type="application/json").json()["state"], "revoked")
        self.assertEqual(self.accept(token).status_code, 404)
        invitation, expired = Invitation.issue(days=1, email="late@example.com", role="read_only", created_by=self.owner)
        Invitation.objects.filter(pk=invitation.pk).update(expires_at=invitation.created_at)
        self.assertEqual(self.client.get(f"/api/v1/auth/invitations/{expired}/").status_code, 404)
        self.assertFalse(User.objects.filter(email="dana@example.com").exists())

    def test_invitations_respect_role_limits_and_existing_accounts(self):
        self.assertEqual(self.invite(role="commercial", sections=["technical"]).status_code, 400)
        self.assertEqual(self.client.post("/api/v1/invitations/", {"email": "x@example.com", "role": "owner"}, content_type="application/json").status_code, 400)
        self.assertEqual(self.client.post("/api/v1/invitations/", {"email": "owner-inv@example.com", "role": "read_only"}, content_type="application/json").status_code, 400)
        self.assertEqual(self.client.post("/api/v1/invitations/", {"email": "r@example.com", "role": "read_only", "can_request_changes": True}, content_type="application/json").status_code, 400)

    def test_only_the_owner_manages_people(self):
        self._make_user("reader-x", "os-read-only")
        self.assertEqual(self.client.get("/api/v1/people/").status_code, 403)
        self.assertEqual(self.client.post("/api/v1/invitations/", {"email": "a@example.com", "role": "read_only"}, content_type="application/json").status_code, 403)

    def test_owner_edits_suspends_and_reactivates_a_collaborator(self):
        sam = self._make_user("sam", "os-read-only")
        self.owner = self._make_user("owner-ppl", "os-owner")
        edited = self.client.patch(f"/api/v1/people/{sam.pk}/", {"role": "commercial", "sections": ["catalog", "commercial"], "products": []}, content_type="application/json")
        self.assertEqual(edited.status_code, 200)
        self.assertEqual((edited.json()["role"], edited.json()["products"]), ("commercial", []))
        self.assertEqual(self.client.patch(f"/api/v1/people/{sam.pk}/", {"sections": ["technical"]}, content_type="application/json").status_code, 400)
        self.assertEqual(self.client.post(f"/api/v1/people/{sam.pk}/suspend/", {}, content_type="application/json").json()["status"], "suspended")
        sam.refresh_from_db()
        self.assertFalse(sam.is_active)
        self.assertEqual(self.client.post(f"/api/v1/people/{sam.pk}/reactivate/", {}, content_type="application/json").json()["status"], "active")
        self.assertEqual(self.client.post(f"/api/v1/people/{self.owner.pk}/suspend/", {}, content_type="application/json").status_code, 409)
        names = [p["email"] for p in self.client.get("/api/v1/people/").json()]
        self.assertIn("owner-ppl@example.com", names)

    def test_rejected_account_is_closed_for_good(self):
        token = self.token_of(self.invite())
        self.accept(token)
        dana = User.objects.get(email="ddev@luminaw.co")
        self.client.force_login(self.owner)
        session = self.client.session
        session["otp_device_id"] = TOTPDevice.objects.get(user=self.owner).persistent_id
        session.save()
        self.assertEqual(self.client.post(f"/api/v1/people/{dana.pk}/reject/", {}, content_type="application/json").json()["status"], "rejected")
        self.assertEqual(self.client.post(f"/api/v1/people/{dana.pk}/reactivate/", {}, content_type="application/json").status_code, 409)


class ChangeLogTests(APITestCaseBase):
    """Every write and decision leaves a ChangeRecord with the object and its before/after diff."""

    def setUp(self):
        super().setUp()
        self.tool = ToolLink.objects.create(name="Sentry", url="https://sentry.io", purpose="Errors", product=self.product)

    def owner(self):
        return self._make_user("owner-log", "os-owner")

    def test_owner_writes_are_logged_with_their_diff(self):
        owner = self.owner()
        self.client.patch(f"/api/v1/tools/{self.tool.pk}/", {"purpose": "Error tracking"}, content_type="application/json")
        created = self.client.post("/api/v1/tools/", {"name": "Grafana", "url": "https://grafana.example", "purpose": "Dashboards"}, content_type="application/json").json()
        self.client.delete(f"/api/v1/tools/{self.tool.pk}/")
        update, create, delete = ChangeRecord.objects.order_by("pk")
        self.assertEqual((update.actor, update.action, update.object_type, update.object_id, update.product_id), (owner, "update", "tools", self.tool.pk, self.product.pk))
        self.assertEqual(update.changes, {"purpose": {"before": "Errors", "after": "Error tracking"}})
        self.assertEqual((create.action, create.object_id, create.changes["name"]), ("create", created["id"], {"before": None, "after": "Grafana"}))
        self.assertEqual((delete.action, delete.object_label, delete.changes["name"]), ("delete", "Sentry", {"before": "Sentry", "after": None}))

    def test_requests_and_decisions_are_logged_against_the_approval(self):
        self._make_user("dev-log", "os-development", products=[self.product], sections=["catalog", "technical"], can_request=True)
        pk = self.client.patch(f"/api/v1/tools/{self.tool.pk}/", {"purpose": "Tracing"}, content_type="application/json").json()["id"]
        rejected_pk = self.client.delete(f"/api/v1/tools/{self.tool.pk}/").json()["id"]
        owner = self.owner()
        self.client.post(f"/api/v1/approvals/{pk}/approve/", {"note": "ok"}, content_type="application/json")
        self.client.post(f"/api/v1/approvals/{rejected_pk}/reject/", {"note": "keep it"}, content_type="application/json")
        request, _, approve, reject = ChangeRecord.objects.order_by("pk")
        self.assertEqual((request.action, request.approval_id, request.changes), ("request", pk, {"purpose": {"before": "Errors", "after": "Tracing"}}))
        self.assertEqual((approve.actor, approve.action, approve.approval_id, approve.note), (owner, "approve", pk, "ok"))
        self.assertEqual(approve.changes, {"purpose": {"before": "Errors", "after": "Tracing"}})
        self.assertEqual((reject.action, reject.approval_id, reject.object_label, reject.changes), ("reject", rejected_pk, "Sentry", {}))

    def test_people_and_invitation_events_are_logged_without_the_token(self):
        owner = self.owner()
        invite = self.client.post("/api/v1/invitations/", {"email": "lee@example.com", "role": "read_only", "sections": ["catalog"]}, content_type="application/json").json()
        token = invite["invite_url"].rsplit("/", 1)[1]
        self.client.logout()
        self.client.post(f"/api/v1/auth/invitations/{token}/", {"first_name": "Lee", "last_name": "Ro", "password": "Correct-Horse-" + "Battery-42"}, content_type="application/json")
        lee = User.objects.get(email="lro@luminaw.co")
        self.client.force_login(owner)
        session = self.client.session
        session["otp_device_id"] = TOTPDevice.objects.get(user=owner).persistent_id
        session.save()
        self.client.post(f"/api/v1/people/{lee.pk}/approve/", {}, content_type="application/json")
        self.client.patch(f"/api/v1/people/{lee.pk}/", {"sections": ["catalog", "technical"]}, content_type="application/json")
        actions = list(ChangeRecord.objects.order_by("pk").values_list("action", "object_type", "actor_label"))
        self.assertEqual(
            actions,
            [("invite", "invitations", owner.email), ("accept", "invitations", "lro@luminaw.co"), ("approve", "people", owner.email), ("update", "people", owner.email)],
        )
        approve = ChangeRecord.objects.get(action="approve")
        self.assertEqual(approve.changes["status"], {"before": "pending", "after": "active"})
        self.assertEqual(ChangeRecord.objects.get(action="update").changes["sections"], {"before": ["catalog"], "after": ["catalog", "technical"]})
        self.assertNotIn(token, str(list(ChangeRecord.objects.values_list("changes", flat=True))))

    def test_only_the_owner_reads_the_log_with_filters(self):
        self.owner()
        self.client.patch(f"/api/v1/tools/{self.tool.pk}/", {"purpose": "x"}, content_type="application/json")
        self.client.post("/api/v1/tools/", {"name": "B", "url": "https://b.example", "purpose": "y"}, content_type="application/json")
        self.assertEqual([r["action"] for r in self.client.get("/api/v1/audit/").json()], ["create", "update"])
        self.assertEqual([r["action"] for r in self.client.get("/api/v1/audit/?action=update").json()], ["update"])
        self.assertEqual(len(self.client.get(f"/api/v1/audit/?product={self.product.pk}").json()), 1)
        self.assertEqual(len(self.client.get("/api/v1/audit/?limit=1").json()), 1)
        self._make_user("reader-log", "os-read-only")
        self.assertEqual(self.client.get("/api/v1/audit/").status_code, 403)

    def test_change_records_are_read_only_in_admin(self):
        from django.contrib import admin

        model_admin = admin.site._registry[ChangeRecord]
        self.assertFalse(model_admin.has_add_permission(None))
        self.assertFalse(model_admin.has_change_permission(None))
        self.assertFalse(model_admin.has_delete_permission(None))


class AgentPrincipalTests(APITestCaseBase):
    """An agent is a non-human identity with a role, product scope and its own audit trail."""

    def setUp(self):
        super().setUp()
        self.other = Product.objects.create(name="OKroot", description="Nutrition")
        self.tool = ToolLink.objects.create(name="Sentry", url="https://sentry.io", purpose="Errors", product=self.product)
        ToolLink.objects.create(name="Hidden", url="https://hidden.example", purpose="x", product=self.other)
        self.owner = self._make_user("owner-agents", "os-owner")

    def create_agent(self, **overrides):
        payload = {"name": "Docs bot", "description": "Keeps tools tidy", "role": "development", "products": [self.product.pk], "sections": ["catalog", "technical"], "can_request_changes": True}
        payload.update(overrides)
        return self.client.post("/api/v1/agents/", payload, content_type="application/json")

    def issue(self, agent_id):
        return self.client.post(f"/api/v1/agents/{agent_id}/tokens/", {"label": "ci"}, content_type="application/json").json()

    def as_agent(self, token):
        from django.test import Client

        return Client(HTTP_AUTHORIZATION=f"Bearer {token}", enforce_csrf_checks=True)

    def test_owner_registers_an_agent_with_role_and_scope(self):
        response = self.create_agent()
        self.assertEqual(response.status_code, 201)
        body = response.json()
        self.assertEqual((body["role"], body["products"], body["status"], body["tokens"]), ("development", [self.product.pk], "active", []))
        agent = Agent.objects.get()
        self.assertFalse(agent.user.has_usable_password())
        person = next(p for p in self.client.get("/api/v1/people/").json() if p["id"] == agent.user_id)
        self.assertEqual(person["kind"], "agent")
        self.assertEqual(self.create_agent(name="Seller", role="commercial", sections=["technical"]).status_code, 400)
        self.assertEqual(self.create_agent(name="Boss", role="owner").status_code, 400)

    def test_new_agents_report_to_the_orchestrator_and_reporting_lines_cannot_loop(self):
        boss = self.create_agent(name="Orchestrator", runtime="worker", capability="orchestrator").json()
        self.assertIsNone(boss["reports_to"])
        helper = self.create_agent().json()
        self.assertEqual(helper["reports_to"], boss["id"])
        loop = self.client.patch(f"/api/v1/agents/{boss['id']}/", {"reports_to": helper["id"]}, content_type="application/json")
        self.assertEqual(loop.status_code, 400)
        self.assertIn("reports_to", loop.json())
        to_owner = self.client.patch(f"/api/v1/agents/{helper['id']}/", {"reports_to": None}, content_type="application/json")
        self.assertEqual((to_owner.status_code, to_owner.json()["reports_to"]), (200, None))

    def test_an_agent_reads_its_scope_and_its_writes_wait_for_approval(self):
        agent_id = self.create_agent().json()["id"]
        issued = self.issue(agent_id)
        self.assertTrue(issued["token"].startswith("los_"))
        self.assertFalse(AgentToken.objects.filter(token_hash=issued["token"]).exists(), "only the hash is stored")
        self.assertNotIn("token", self.client.get(f"/api/v1/agents/{agent_id}/").json()["tokens"][0])

        bot = self.as_agent(issued["token"])
        self.assertEqual([t["name"] for t in bot.get("/api/v1/tools/").json()], ["Sentry"])
        self.assertEqual(bot.get("/api/v1/auth/me/").json()["user"]["kind"], "agent")
        response = bot.patch(f"/api/v1/tools/{self.tool.pk}/", {"purpose": "Tracing"}, content_type="application/json")
        self.assertEqual(response.status_code, 202)
        self.assertEqual(Approval.objects.get().requested_by, Agent.objects.get().user)
        logged = ChangeRecord.objects.get(action="request")
        self.assertEqual((logged.actor_kind, logged.actor_label), ("agent", "agent-docs-bot"))
        self.assertEqual([r["action"] for r in self.client.get("/api/v1/audit/?actor_kind=agent").json()], ["request"])
        self.assertIsNotNone(AgentToken.objects.get().last_used_at)

    def test_agents_cannot_administer_or_sign_in(self):
        agent_id = self.create_agent().json()["id"]
        bot = self.as_agent(self.issue(agent_id)["token"])
        for url in ("/api/v1/people/", "/api/v1/agents/", "/api/v1/audit/", "/api/v1/invitations/"):
            self.assertEqual(bot.get(url).status_code, 403, url)
        self.client.logout()
        self.assertEqual(self.client.post("/api/v1/auth/login/", {"email": "agent-docs-bot", "password": "x"}, content_type="application/json").status_code, 400)

    def test_revoked_tokens_and_suspended_agents_are_refused(self):
        agent = self.create_agent().json()
        first, second = self.issue(agent["id"]), self.issue(agent["id"])
        # Session authentication comes first, so DRF answers a failed token with 403, like any refused request.
        self.client.post(f"/api/v1/agents/{agent['id']}/tokens/{first['id']}/revoke/", {}, content_type="application/json")
        self.assertEqual(self.as_agent(first["token"]).get("/api/v1/tools/").status_code, 403)
        self.assertEqual(self.as_agent(second["token"]).get("/api/v1/tools/").status_code, 200)
        self.client.post(f"/api/v1/people/{agent['user']}/suspend/", {}, content_type="application/json")
        self.assertEqual(self.as_agent(second["token"]).get("/api/v1/tools/").status_code, 403)
        self.assertEqual(self.as_agent("los_not-a-real-token").get("/api/v1/tools/").status_code, 403)
        actions = list(ChangeRecord.objects.filter(object_type__in=["agents", "agent-tokens"]).order_by("pk").values_list("action", "object_type"))
        self.assertEqual(actions, [("create", "agents"), ("create", "agent-tokens"), ("create", "agent-tokens"), ("revoke", "agent-tokens")])
        self.assertNotIn(first["token"], str(list(ChangeRecord.objects.values_list("changes", flat=True))))


class SelfServiceProfileTests(APITestCaseBase):
    """A person edits their own name, email, password and photo; email and password need a fresh TOTP code."""

    NEW_PASSWORD = "Another-Valid-" + "Pass-987"

    def setUp(self):
        super().setUp()
        self.user = self._make_user("self_service", "os-owner")
        self.device = TOTPDevice.objects.get(user=self.user)

    def _code(self):
        from django_otp.oath import TOTP

        totp = TOTP(self.device.bin_key, self.device.step, self.device.t0, self.device.digits, self.device.drift)
        return f"{totp.token():06d}"

    def _put_photo(self, upload):
        from django.test.client import BOUNDARY, MULTIPART_CONTENT, encode_multipart

        return self.client.put("/api/v1/profile/photo/", encode_multipart(BOUNDARY, {"photo": upload}), content_type=MULTIPART_CONTENT)

    def _image(self, fmt="PNG", size=(800, 600)):
        from io import BytesIO

        from django.core.files.uploadedfile import SimpleUploadedFile
        from PIL import Image

        buffer = BytesIO()
        Image.new("RGB", size, (20, 120, 200)).save(buffer, fmt)
        return SimpleUploadedFile(f"me.{fmt.lower()}", buffer.getvalue(), content_type=f"image/{fmt.lower()}")

    def test_name_changes_without_a_code_and_is_audited(self):
        response = self.client.patch("/api/v1/profile/", {"first_name": " Sam ", "last_name": "Lee"}, content_type="application/json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["user"]["full_name"], "Sam Lee")
        entry = ChangeRecord.objects.get(object_type="profile")
        self.assertEqual(entry.changes["first_name"], {"before": "Alex", "after": "Sam"})

    def test_email_change_requires_a_valid_code(self):
        response = self.client.patch("/api/v1/profile/", {"email": "new@luminaw.co"}, content_type="application/json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["code"], "invalid_token")
        response = self.client.patch("/api/v1/profile/", {"email": "new@luminaw.co", "token": "000000"}, content_type="application/json")
        self.assertEqual(response.status_code, 400)
        self.user.refresh_from_db()
        self.assertEqual(self.user.email, "self_service@example.com")

        self.device.refresh_from_db()
        self.device.throttle_reset()

        response = self.client.patch("/api/v1/profile/", {"email": "new@luminaw.co", "token": self._code()}, content_type="application/json")
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.email, "new@luminaw.co")

    def test_email_must_be_unique(self):
        other = self._make_user("other_person", "os-read-only", verified=False)
        User.objects.filter(pk=other.pk).update(email="other_person@luminaw.co")
        self.client.force_login(self.user)
        session = self.client.session
        session["otp_device_id"] = self.device.persistent_id
        session.save()
        response = self.client.patch("/api/v1/profile/", {"email": "OTHER_PERSON@luminaw.co", "token": self._code()}, content_type="application/json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.json())

    def test_password_change_needs_code_and_keeps_the_session(self):
        response = self.client.post("/api/v1/profile/password/", {"current_password": self.pw, "new_password": self.NEW_PASSWORD, "token": "123"}, content_type="application/json")
        self.assertEqual(response.status_code, 400)
        response = self.client.post("/api/v1/profile/password/", {"current_password": self.pw, "new_password": "short", "token": self._code()}, content_type="application/json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("new_password", response.json())

        self.device.refresh_from_db()
        self.device.last_t = -1
        self.device.save(update_fields=["last_t"])
        self.device.throttle_reset()
        response = self.client.post("/api/v1/profile/password/", {"current_password": self.pw, "new_password": self.NEW_PASSWORD, "token": self._code()}, content_type="application/json")
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(self.NEW_PASSWORD))
        self.assertTrue(self.client.get("/api/v1/auth/me/").json()["mfa_verified"])
        self.assertEqual(ChangeRecord.objects.get(object_type="profile").note, "Password changed.")

    def test_password_change_needs_the_current_password(self):
        response = self.client.post(
            "/api/v1/profile/password/", {"current_password": "wrong", "new_password": self.NEW_PASSWORD, "token": self._code()}, content_type="application/json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("current_password", response.json())
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(self.pw))

    def test_a_code_cannot_be_replayed(self):
        code = self._code()
        first = self.client.post("/api/v1/profile/password/", {"current_password": self.pw, "new_password": self.NEW_PASSWORD, "token": code}, content_type="application/json")
        self.assertEqual(first.status_code, 200)
        again = self.client.patch("/api/v1/profile/", {"email": "replay@luminaw.co", "token": code}, content_type="application/json")
        self.assertEqual(again.status_code, 400)

    def test_photo_is_reencoded_served_and_removed(self):
        response = self._put_photo(self._image("JPEG"))
        self.assertEqual(response.status_code, 200)
        url = response.json()["user"]["photo_url"]
        self.assertTrue(url.startswith(f"/api/v1/users/{self.user.pk}/photo/?v="))
        served = self.client.get(url)
        self.assertEqual(served.status_code, 200)
        self.assertEqual(served["Content-Type"], "image/webp")
        from io import BytesIO

        from PIL import Image

        self.assertEqual(Image.open(BytesIO(served.content)).size, (512, 512))

        response = self.client.delete("/api/v1/profile/photo/")
        self.assertIsNone(response.json()["user"]["photo_url"])
        self.assertEqual(self.client.get(url).status_code, 404)

    def test_photo_rejects_files_that_are_not_images(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        fake = SimpleUploadedFile("me.png", b"<svg onload=alert(1)>", content_type="image/png")
        response = self._put_photo(fake)
        self.assertEqual(response.status_code, 400)
        self.assertIsNone(self.client.get("/api/v1/auth/me/").json()["user"]["photo_url"])

    def test_email_must_be_on_the_company_domain(self):
        response = self.client.patch("/api/v1/profile/", {"email": "me@gmail.com", "token": self._code()}, content_type="application/json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("email", response.json())

    def test_only_the_owner_changes_company_and_personal_data(self):
        reader = self._make_user("reader_person", "os-read-only")
        for change in ({"first_name": "X"}, {"last_name": "Y"}, {"email": "reader.p@luminaw.co"}, {"job_title": "Boss"}, {"id_document": "12345"}, {"id_document_type": "cc"}, {"phone": "3001234567"}, {"birth_date": "1990-01-01"}):
            response = self.client.patch("/api/v1/profile/", change, content_type="application/json")
            self.assertEqual(response.status_code, 403, change)
            self.assertEqual(response.json()["code"], "owner_only")
        unchanged = self.client.patch("/api/v1/profile/", {"first_name": "Alex"}, content_type="application/json")
        self.assertEqual(unchanged.status_code, 200)
        reader.refresh_from_db()
        self.assertEqual((reader.first_name, reader.username), ("Alex", "reader_person"))

    def test_details_show_the_organisation_account_and_security_facts(self):
        owner = User.objects.create_user(username="boss", email="boss@luminaw.co", first_name="Ana", last_name="Owner")
        reader = self._make_user("reader_details", "os-read-only", sections=["catalog"])
        Invitation.objects.create(email="r@example.com", role="read_only", token_hash="h" * 64, expires_at=timezone.now(), created_by=owner, accepted_user=reader)
        reader.os_membership.departments = ["engineering", "commercial"]
        reader.os_membership.save()
        body = self.client.get("/api/v1/profile/details/").json()
        self.assertEqual([item["label"] for item in body["departments"]], ["Engineering", "Commercial"])
        self.assertEqual(body["products"], [{"id": self.product.pk, "name": self.product.name}])
        self.assertFalse(body["all_products"])
        self.assertEqual(body["sections"], ["catalog"])
        self.assertEqual(body["invited_by"], "Ana Owner")
        self.assertIsNotNone(body["mfa_since"])
        self.assertIsNone(body["password_changed_at"])
        self.assertEqual(body["timezone"], "America/Bogota")

    def test_everyone_sets_preferences_and_only_the_owner_the_job_title(self):
        self._make_user("reader_prefs", "os-read-only")
        saved = self.client.patch("/api/v1/profile/", {"language": "es", "timezone": "Europe/Madrid"}, content_type="application/json")
        self.assertEqual(saved.status_code, 200)
        self.assertEqual((saved.json()["user"]["language"], saved.json()["user"]["timezone"]), ("es", "Europe/Madrid"))
        self.assertEqual(self.client.patch("/api/v1/profile/", {"timezone": "Mars/Base"}, content_type="application/json").status_code, 400)
        self.assertEqual(self.client.patch("/api/v1/profile/", {"job_title": "CTO"}, content_type="application/json").json()["code"], "owner_only")
        self._make_user("owner_title", "os-owner")
        self.assertEqual(self.client.patch("/api/v1/profile/", {"job_title": "Founder"}, content_type="application/json").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/profile/details/").json()["job_title"], "Founder")

    def test_sessions_are_listed_and_ended_but_not_the_current_one(self):
        from django.test import Client

        other = Client()
        other.force_login(self.user)
        SignInSession.objects.filter(session_key=other.session.session_key).update(user_agent="Phone")
        listed = self.client.get("/api/v1/profile/sessions/").json()
        self.assertEqual(len(listed), 2)
        current = next(row for row in listed if row["current"])
        phone = next(row for row in listed if not row["current"])
        self.assertEqual(phone["user_agent"], "Phone")
        self.assertEqual(self.client.delete(f"/api/v1/profile/sessions/{current['id']}/").status_code, 409)
        self.assertEqual(self.client.delete(f"/api/v1/profile/sessions/{phone['id']}/").status_code, 204)
        self.assertEqual(other.get("/api/v1/auth/me/").json()["authenticated"], False)
        self.assertEqual(len(self.client.get("/api/v1/profile/sessions/").json()), 1)

    def test_a_password_change_ends_other_sessions_and_is_dated(self):
        from django.test import Client

        other = Client()
        other.force_login(self.user)
        response = self.client.post(
            "/api/v1/profile/password/", {"current_password": self.pw, "new_password": self.NEW_PASSWORD, "token": self._code()}, content_type="application/json"
        )
        self.assertEqual(response.status_code, 200)
        listed = self.client.get("/api/v1/profile/sessions/").json()
        self.assertEqual([row["current"] for row in listed], [True])
        self.assertIsNotNone(self.client.get("/api/v1/profile/details/").json()["password_changed_at"])

    def test_activity_lists_my_changes_and_sign_ins(self):
        self.client.patch("/api/v1/profile/", {"first_name": "Sam"}, content_type="application/json")
        kinds = {item["kind"] for item in self.client.get("/api/v1/profile/activity/").json()["results"]}
        self.assertEqual(kinds, {"change", "sign_in"})

    def test_activity_pages_through_the_whole_history(self):
        for index in range(25):
            self.client.patch("/api/v1/profile/", {"timezone": "UTC" if index % 2 else "America/Bogota"}, content_type="application/json")
        first = self.client.get("/api/v1/profile/activity/").json()
        total = first["count"]
        self.assertGreaterEqual(total, 25)
        self.assertEqual(len(first["results"]), min(total, 20))
        seen = [item["at"] for item in first["results"]]
        page = 2
        while len(seen) < total:
            rows = self.client.get(f"/api/v1/profile/activity/?page={page}").json()["results"]
            self.assertTrue(rows)
            seen += [item["at"] for item in rows]
            page += 1
        self.assertEqual(seen, sorted(seen, reverse=True))
        self.assertEqual(self.client.get("/api/v1/profile/activity/?page=x").json()["page"], 1)

    def test_full_name_is_split_by_the_spanish_convention_and_checked(self):
        for full_name, expected in (
            ("Ana Torres", ("Ana", "Torres")),
            ("Ana Torres Gómez", ("Ana", "Torres Gómez")),
            ("María José Pérez Núñez", ("María José", "Pérez Núñez")),
        ):
            response = self.client.patch("/api/v1/profile/", {"full_name": full_name}, content_type="application/json")
            self.assertEqual(response.status_code, 200, full_name)
            self.user.refresh_from_db()
            self.assertEqual((self.user.first_name, self.user.last_name), expected)
        for bad in ("Ana", "Ana T0rres", "Ana <script>", "  "):
            self.assertEqual(self.client.patch("/api/v1/profile/", {"full_name": bad}, content_type="application/json").status_code, 400, bad)

    def test_document_numbers_follow_their_type(self):
        cases = (
            ({"id_document_type": "cc", "id_document": "1020304050"}, 200),
            ({"id_document_type": "cc", "id_document": "10.203.040"}, 400),
            ({"id_document_type": "cc", "id_document": "AB12345"}, 400),
            ({"id_document_type": "pa", "id_document": "ab123456"}, 200),
            ({"id_document_type": "xx", "id_document": "123456"}, 400),
        )
        for payload, code in cases:
            self.assertEqual(self.client.patch("/api/v1/profile/", payload, content_type="application/json").status_code, code, payload)
        details = self.client.get("/api/v1/profile/details/").json()
        self.assertEqual((details["id_document_type"], details["id_document"]), ("pa", "AB123456"))

    def test_phone_takes_digits_with_an_optional_plus(self):
        for phone, code in (("+57 300 123 4567", 200), ("3001234567", 200), ("300-ABC-4567", 400), ("12", 400)):
            self.assertEqual(self.client.patch("/api/v1/profile/", {"phone": phone}, content_type="application/json").status_code, code, phone)
        self.assertEqual(self.client.get("/api/v1/profile/details/").json()["phone"], "3001234567")

    def test_the_owner_sets_id_document_and_birth_date(self):
        payload = {"id_document": "1020304050", "birth_date": "1990-05-17"}
        response = self.client.patch("/api/v1/profile/", payload, content_type="application/json")
        self.assertEqual(response.status_code, 200)
        details = self.client.get("/api/v1/profile/details/").json()
        self.assertEqual((details["id_document"], details["birth_date"]), ("1020304050", "1990-05-17"))
        for bad in ({"birth_date": "2999-01-01"}, {"id_document": " "}):
            self.assertEqual(self.client.patch("/api/v1/profile/", bad, content_type="application/json").status_code, 400, bad)

    def test_the_username_follows_the_email_and_is_never_set_alone(self):
        self.client.patch("/api/v1/profile/", {"username": "custom"}, content_type="application/json")
        self.user.refresh_from_db()
        self.assertEqual(self.user.username, "self_service", "a username alone is ignored")
        response = self.client.patch("/api/v1/profile/", {"email": "a.rivera@luminaw.co", "token": self._code()}, content_type="application/json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["user"]["username"], "a.rivera")
        self._make_user("taken", "os-read-only", verified=False)
        self.client.force_login(self.user)
        session = self.client.session
        session["otp_device_id"] = self.device.persistent_id
        session.save()
        clash = self.client.patch("/api/v1/profile/", {"email": "taken@luminaw.co", "token": self._code()}, content_type="application/json")
        self.assertEqual(clash.status_code, 400)
        self.assertIn("email", clash.json())

    def test_every_identity_field_is_required(self):
        for blank in ({"first_name": ""}, {"last_name": ""}, {"job_title": "  "}):
            self.assertEqual(self.client.patch("/api/v1/profile/", blank, content_type="application/json").status_code, 400, blank)

    def test_existing_usernames_are_aligned_with_their_email(self):
        from importlib import import_module

        from django.apps import apps

        migration = import_module("governance.migrations.0022_username_from_email")
        mismatched = User.objects.create_user(username="old_name", email="vramirez@luminaw.co")
        clash = User.objects.create_user(username="other", email="self_service@luminaw.co")
        migration.username_from_email(apps, None)
        mismatched.refresh_from_db()
        clash.refresh_from_db()
        self.assertEqual(mismatched.username, "vramirez")
        self.assertEqual(clash.username, "other", "a username another account holds is left alone")

    def _totp(self, device):
        from django_otp.oath import TOTP

        return f"{TOTP(device.bin_key, device.step, device.t0, device.digits, device.drift).token():06d}"

    def test_authenticator_is_replaced_with_codes_from_both_apps(self):
        setup = self.client.get("/api/v1/profile/authenticator/").json()
        self.assertIn("<svg", setup["qr_svg"])
        self.assertEqual(self.client.get("/api/v1/profile/authenticator/").json()["secret"], setup["secret"])
        pending = TOTPDevice.objects.get(user=self.user, confirmed=False)

        url = "/api/v1/profile/authenticator/"
        response = self.client.post(url, {"token": "000000", "new_token": self._totp(pending)}, content_type="application/json")
        self.assertEqual(response.json()["code"], "invalid_token")
        self.device.refresh_from_db()
        self.device.throttle_reset()
        response = self.client.post(url, {"token": self._code(), "new_token": "000000"}, content_type="application/json")
        self.assertEqual(response.json()["code"], "invalid_new_token")
        self.assertTrue(TOTPDevice.objects.filter(pk=self.device.pk, confirmed=True).exists())

        self.device.refresh_from_db()
        self.device.last_t = -1
        self.device.save(update_fields=["last_t"])
        self.device.throttle_reset()
        pending.refresh_from_db()
        pending.throttle_reset()
        response = self.client.post(url, {"token": self._code(), "new_token": self._totp(pending)}, content_type="application/json")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["mfa_verified"])
        self.assertEqual(list(TOTPDevice.objects.filter(user=self.user).values_list("pk", "confirmed")), [(pending.pk, True)])
        self.assertTrue(self.client.get("/api/v1/auth/me/").json()["mfa_verified"])
        self.assertEqual(ChangeRecord.objects.get(object_type="profile").note, "Authenticator app replaced.")

    def test_authenticator_replacement_needs_a_started_setup(self):
        response = self.client.post("/api/v1/profile/authenticator/", {"token": self._code(), "new_token": "123456"}, content_type="application/json")
        self.assertEqual(response.json()["code"], "invalid_new_token")
        self.assertTrue(TOTPDevice.objects.filter(pk=self.device.pk, confirmed=True).exists())

    def test_profile_needs_a_verified_session(self):
        unverified = self._make_user("unverified", "os-read-only", verified=False)
        self.client.logout()
        self.client.force_login(unverified)
        response = self.client.patch("/api/v1/profile/", {"first_name": "X"}, content_type="application/json")
        self.assertEqual(response.status_code, 403)

    def test_agents_have_no_profile(self):
        from django.test import Client as HTTPClient

        self._make_user("owner-profile", "os-owner")
        agent = self.client.post(
            "/api/v1/agents/",
            {"name": "Bot", "description": "x", "role": "read_only", "products": [self.product.pk], "sections": ["catalog"]},
            content_type="application/json",
        ).json()
        token = self.client.post(f"/api/v1/agents/{agent['id']}/tokens/", {"label": "ci"}, content_type="application/json").json()["token"]
        response = HTTPClient(HTTP_AUTHORIZATION=f"Bearer {token}").patch("/api/v1/profile/", {"first_name": "X"}, content_type="application/json")
        self.assertEqual(response.status_code, 403)
