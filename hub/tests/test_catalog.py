import csv
import io
from datetime import date, timedelta
from decimal import Decimal

from django.utils import timezone

from engineering.tests.test_engineering import PlatformBase
from governance.models import ChangeRecord
from hub import catalog
from hub.models import Integration
from infra.models import Alert, Credential
from work.models import Run


class IntegrationsCatalogTests(PlatformBase):
    def test_the_catalog_shows_scopes_consumption_and_the_credential_rotation(self):
        Credential.objects.create(name="Vercel token", location="env:VERCEL_TOKEN", rotated_at=date(2026, 1, 1), rotate_every_days=90)
        vercel = Integration.objects.create(name="Vercel", kind="vercel", scopes=["deployments:read"], credential_ref="env:VERCEL_TOKEN")
        updated = self.client.patch(f"/api/v1/hub/integrations/{vercel.pk}/", {"consumption_limit": "1000", "consumption_unit": "requests", "consumption_used": "850"}, content_type="application/json").json()
        self.assertIsNotNone(updated["consumption_updated_at"])
        row = next(item for item in self.client.get("/api/v1/hub/catalog/").json() if item["name"] == "Vercel")
        self.assertEqual((row["scopes"], row["consumption"]["share"], row["credential"]["rotation_due"], row["credential"]["overdue"]), (["deployments:read"], 0.85, "2026-04-01", True))
        catalog.check_consumption()
        self.assertEqual(Alert.objects.get(key=f"consumption:{vercel.pk}", resolved_at=None).severity, "medium")
        Integration.objects.filter(pk=vercel.pk).update(consumption_used=Decimal("100"))
        catalog.check_consumption()
        self.assertFalse(Alert.objects.filter(key=f"consumption:{vercel.pk}", resolved_at=None).exists())

    def test_anthropic_consumption_is_the_cost_of_this_months_runs(self):
        anthropic = Integration.objects.create(name="Anthropic", kind="anthropic", consumption_limit=Decimal("10"))
        Run.objects.create(cost_usd=Decimal("12.5"))
        Run.objects.filter(pk=Run.objects.create(cost_usd=Decimal("99")).pk).update(started_at=timezone.now() - timedelta(days=40))
        catalog.check_consumption()
        anthropic.refresh_from_db()
        self.assertEqual((anthropic.consumption_used, anthropic.consumption_unit), (Decimal("12.50"), "USD"))
        self.assertEqual(Alert.objects.get(key=f"consumption:{anthropic.pk}", resolved_at=None).severity, "high")

    def test_a_salesperson_does_not_read_the_catalog(self):
        self.login(self.seller)
        self.assertEqual(self.client.get("/api/v1/hub/catalog/").status_code, 403)


class AuditExportTests(PlatformBase):
    def test_the_owner_exports_the_change_log_as_safe_csv_and_the_export_is_recorded(self):
        self.post("/api/v1/engineering/debt/", {"title": "=HYPERLINK(\"http://evil\")"})
        response = self.client.get(f"/api/v1/audit/export/?from={timezone.localdate().isoformat()}&object_type=tech_debt")
        self.assertEqual((response.status_code, response["Content-Type"]), (200, "text/csv; charset=utf-8"))
        rows = list(csv.reader(io.StringIO(b"".join(response.streaming_content).decode())))
        self.assertEqual(rows[0][:4], ["created_at", "actor_label", "actor_kind", "action"])
        self.assertEqual(len(rows), 2)
        self.assertTrue(rows[1][6].startswith("'="))
        self.assertTrue(ChangeRecord.objects.filter(action="export", object_type="audit").exists())
        self.assertEqual(len(list(csv.reader(io.StringIO(b"".join(self.client.get("/api/v1/audit/export/?to=2000-01-01").streaming_content).decode())))), 1)
        self.login(self.reader)
        self.assertEqual(self.client.get("/api/v1/audit/export/").status_code, 403)
