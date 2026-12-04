from datetime import date, timedelta
from decimal import Decimal
from unittest import mock

import httpx
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.utils import timezone

from api.tests import APITestCaseBase
from governance.models import Agent
from hub.models import Dependency, Repository
from infra import checks, probes, selectors
from infra.models import Alert, Credential, DesignSystem, Resource, Subscription
from os_ui.models import Product, PublishState
from work.models import Event, Run

User = get_user_model()
JSON = "application/json"


def transport(routes):
    """httpx transport answering by host: {host: (status, json)}."""

    def handler(request):
        status, body = routes.get(request.url.host, (404, {}))
        return httpx.Response(status, json=body)

    return httpx.MockTransport(handler)


class ChecksTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username="owner", is_superuser=True)
        self.product = Product.objects.create(name="OKroot", description="x", state=PublishState.ACTIVE)
        self.site = Resource.objects.create(product=self.product, kind="service", name="okroot.co", url="https://okroot.example/")

    def test_downtime_opens_one_alert_with_a_task_and_recovery_resolves_it(self):
        checks.run_frequent(transport=transport({"okroot.example": (503, {})}))
        checks.run_frequent(transport=transport({"okroot.example": (503, {})}))
        alert = Alert.objects.get()
        self.assertEqual((alert.kind, alert.severity, alert.product), ("downtime", "critical", self.product))
        self.assertEqual((alert.task.assignee, alert.task.status), (self.owner, "todo"))
        self.assertTrue(Event.objects.filter(name="infra.alert_opened").exists())
        self.site.refresh_from_db()
        self.assertEqual(self.site.status, "down")

        checks.run_frequent(transport=transport({"okroot.example": (200, {})}))
        alert.refresh_from_db()
        self.assertIsNotNone(alert.resolved_at)
        self.assertEqual(alert.task.status, "cancelled")
        self.site.refresh_from_db()
        self.assertEqual(self.site.status, "up")

    def test_expiring_certificate_raises_an_alert_and_a_task(self):
        soon = timezone.now() + timedelta(days=5)
        with mock.patch.object(probes, "certificate_expiry", return_value=soon):
            checks.check_certificates(timezone.now())
        alert = Alert.objects.get(kind="certificate")
        self.assertEqual(alert.severity, "critical")
        self.assertIn("expires in", alert.title)
        self.assertIsNotNone(alert.task)

    @override_settings(VERCEL_TOKEN="vercel-test")
    def test_failed_vercel_deployment_marks_the_resource_down(self):
        deploy = Resource.objects.create(product=self.product, kind="deployment", provider="vercel", name="okroot-page", identifier="prj_1")
        routes = {"api.vercel.com": (200, {"deployments": [{"state": "ERROR"}]})}
        with probes.http_client(transport(routes)) as client:
            checks.check_resource(deploy, client)
        deploy.refresh_from_db()
        self.assertEqual(deploy.status, "down")
        self.assertTrue(Alert.objects.filter(kind="deployment", resolved_at=None).exists())

    def test_unconfigured_provider_is_reported_without_alert(self):
        vm = Resource.objects.create(kind="server", provider="hostinger", name="VPS", identifier="123")
        with probes.http_client(transport({})) as client:
            checks.check_resource(vm, client)
        vm.refresh_from_db()
        self.assertIn("HOSTINGER_API_TOKEN is not set.", vm.status_detail)
        self.assertFalse(Alert.objects.exclude(kind="downtime").exists())

    def test_domain_expiry_from_rdap(self):
        Resource.objects.create(product=self.product, kind="domain", name="okroot.com.co")
        expires = (timezone.now() + timedelta(days=10)).isoformat()
        checks.check_domains(probes.http_client(transport({"rdap.org": (200, {"events": [{"eventAction": "expiration", "eventDate": expires}]})})), timezone.now())
        self.assertEqual(Alert.objects.get(kind="domain").key, "domain:okroot.com.co")

    def test_credential_rotation_and_renewals(self):
        today = timezone.localdate()
        Credential.objects.create(name="Brevo SMTP", location="vault:brevo", rotated_at=today - timedelta(days=200), rotate_every_days=180)
        Subscription.objects.create(provider="Hostinger", service="VPS", amount=Decimal("30"), renewal_date=today + timedelta(days=3))
        checks.check_credentials(today)
        checks.check_renewals(today)
        self.assertEqual(Alert.objects.get(kind="credential").severity, "high")
        self.assertEqual(Alert.objects.get(kind="renewal").task.department, "finance")

    def test_design_system_drift(self):
        repo = Repository.objects.create(full_name="lumina-w/okroot-front", html_url="https://github.com/lumina-w/okroot-front", product=self.product)
        Dependency.objects.create(repository=repo, name="@lumina-w/w-ui", version="^1.5.0")
        DesignSystem.objects.create(name="w-ui", package="@lumina-w/w-ui", latest_version="2.0.0")
        checks.check_design_systems(timezone.now())
        alert = Alert.objects.get(kind="design")
        self.assertIn("1.5.0", alert.title)
        [(system, consumers)] = selectors.design_consumers()
        self.assertTrue(consumers[0]["behind"])
        self.assertFalse(checks.behind("2.0.3", "2.0.0"))

    def test_cost_summary_normalizes_yearly_and_adds_ai_cost(self):
        Subscription.objects.create(provider="Hostinger", service="VPS", amount=Decimal("120"), period="yearly", product=self.product)
        Subscription.objects.create(provider="Vercel", service="Pro", amount=Decimal("20"), category="hosting")
        agent = Agent.objects.create(user=User.objects.create_user(username="agent-ops"), name="Operations", created_by=self.owner)
        Run.objects.create(agent=agent, source="worker", status="succeeded", cost_usd=Decimal("0.4200"))
        summary = selectors.cost_summary()
        self.assertEqual(summary["subscriptions_monthly"], {"USD": "30.00"})
        self.assertEqual(summary["by_product"]["OKroot"], {"USD": "10.00"})
        self.assertEqual(summary["ai_cost_usd"], "0.42")
        self.assertEqual(summary["ai_by_agent"][0]["agent"], "Operations")


class PlatformAPITests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.owner = self._make_user("owner-platform", "os-owner")

    def test_resources_checklist_incidents_and_product_view(self):
        created = self.client.post("/api/v1/platform/resources/", {"product": self.product.pk, "kind": "service", "name": "terracore.co", "url": "https://terracore.example/"}, content_type=JSON)
        self.assertEqual(created.status_code, 201, created.content)
        checklist = self.client.get(f"/api/v1/platform/checklist/?product={self.product.pk}").json()
        self.assertEqual(checklist[0]["status"], "unknown")
        answered = self.client.post("/api/v1/platform/checklist/", {"product": self.product.pk, "key": "mfa", "status": "pass"}, content_type=JSON)
        self.assertEqual(answered.status_code, 201, answered.content)
        self.assertEqual(self.client.post("/api/v1/platform/checklist/", {"product": self.product.pk, "key": "nope", "status": "pass"}, content_type=JSON).status_code, 400)
        self.client.post("/api/v1/platform/incidents/", {"product": self.product.pk, "title": "Login outage", "severity": "sev2", "status": "resolved"}, content_type=JSON)
        body = self.client.get(f"/api/v1/products/{self.product.pk}/platform/").json()
        self.assertEqual([item["name"] for item in body["resources"]], ["terracore.co"])
        self.assertIsNotNone(body["incidents"][0]["resolved_at"])

    def test_credentials_refuse_secret_values(self):
        refused = self.client.post("/api/v1/platform/credentials/", {"name": "Vercel", "location": "vrc_1234567890"}, content_type=JSON)
        self.assertEqual(refused.status_code, 400)
        ok = self.client.post("/api/v1/platform/credentials/", {"name": "Vercel", "location": "env:VERCEL_TOKEN", "rotated_at": date.today().isoformat()}, content_type=JSON)
        self.assertEqual(ok.status_code, 201, ok.content)
        self.assertIsNotNone(ok.json()["rotation_due"])

    def test_costs_engineering_and_executive_alerts(self):
        self.client.post("/api/v1/platform/subscriptions/", {"provider": "Vercel", "service": "Pro", "amount": "20.00", "currency": "usd"}, content_type=JSON)
        self.assertEqual(self.client.get("/api/v1/platform/costs/").json()["subscriptions_monthly"], {"USD": "20.00"})
        Repository.objects.create(full_name="lumina-w/terracore-front", html_url="https://github.com/x", product=self.product, ci_status="failure", open_pr_count=2)
        rows = self.client.get("/api/v1/platform/engineering/").json()
        self.assertEqual((rows[0]["product"], rows[0]["ci_status"], rows[0]["open_prs"]), ("TerraCore", "failure", 2))
        Alert.objects.create(key="x", kind="downtime", severity="high", title="Down")
        self.assertEqual(self.client.get("/api/v1/office/executive/").json()["alerts"]["operations"], {"high": 1})

    def test_read_only_reads_but_cannot_write(self):
        self._make_user("viewer-platform", "os-read-only")
        self.assertEqual(self.client.get("/api/v1/platform/resources/").status_code, 200)
        self.assertEqual(self.client.post("/api/v1/platform/resources/", {"kind": "service", "name": "x"}, content_type=JSON).status_code, 403)


class CertificateProbeTests(TestCase):
    def test_the_certificate_probe_refuses_tls_below_1_2(self):
        import ssl

        context = mock.MagicMock()
        context.wrap_socket.return_value.__enter__.return_value.getpeercert.return_value = {"notAfter": "Jan  1 00:00:00 2030 GMT"}
        with mock.patch.object(probes.ssl, "create_default_context", return_value=context), mock.patch.object(probes.socket, "create_connection"):
            expires = probes.certificate_expiry("https://example.test/")
        self.assertEqual(context.minimum_version, ssl.TLSVersion.TLSv1_2)
        self.assertEqual(expires.year, 2030)
