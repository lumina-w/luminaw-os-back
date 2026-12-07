"""Product catalog replica (`/internal/catalog/v1`, mikairo-back ADR 0016)."""

import hashlib
from pathlib import Path

import yaml
from django.conf import settings
from django.test import Client as HttpClient

from integrations.models import ProductCatalog, SyncKind, SyncRun
from integrations.scheduler import run_due
from integrations.sync import sync_catalog
from os_ui.models import Product
from os_ui.tests import make_user, sign_in_verified

from integrations.tests.fakes import CATALOG_PREFIX, ProducerTestCase, stamp
from integrations.tests.test_contract_and_views import mismatches

CATALOG_DIR = Path(settings.BASE_DIR) / "contract" / "catalog" / "v1"
CATALOG_URL = "https://mikairo.test/internal/catalog/v1"


def load_catalog_contract():
    return yaml.safe_load((CATALOG_DIR / "openapi.yaml").read_text(encoding="utf-8"))


class CatalogContractTests(ProducerTestCase):
    def test_vendored_contract_matches_its_checksum(self):
        expected = (CATALOG_DIR / "SHA256SUMS").read_text().split()[0]
        self.assertEqual(hashlib.sha256((CATALOG_DIR / "openapi.yaml").read_bytes()).hexdigest(), expected)

    def test_fake_catalog_answers_match_the_contract(self):
        doc = load_catalog_contract()
        for path, body in self.producer.catalog.items():
            schema = doc["paths"][f"{CATALOG_PREFIX}{path}"]["get"]["responses"]["200"]["content"]["application/json"]["schema"]
            if path in ("/product", "/technical"):
                self.assertEqual(mismatches(doc, schema, body, path), [])
                continue
            item_schema = schema["properties"]["items"]["items"]
            for row in body["items"]:
                self.assertEqual(mismatches(doc, item_schema, row, path), [], path)


class CatalogSyncTests(ProducerTestCase):
    def setUp(self):
        super().setUp()
        self.source.catalog_base_url = CATALOG_URL
        self.source.save()

    def test_catalog_is_pulled_with_the_catalog_scope_and_ordered(self):
        run_due(client_factory=lambda source: self.make_client(source))
        catalog = ProductCatalog.objects.get(source=self.source)
        self.assertEqual(catalog.product["tagline"], {"es": "Habitos que duran", "en": "Habits that last"})
        self.assertEqual([row["code"] for row in catalog.features], ["calendar", "streaks"])
        self.assertEqual(catalog.plans[0]["prices"][0]["amount"], "0.00")
        self.assertEqual(catalog.faqs[0]["code"], "offline")
        self.assertEqual(catalog.updated_at.isoformat().replace("+00:00", "Z"), stamp(29))
        catalog_requests = [r for r in self.producer.requests if r["path"].startswith(CATALOG_PREFIX)]
        self.assertEqual({r["path"] for r in catalog_requests}, {f"{CATALOG_PREFIX}{p}" for p in ("/product", "/features", "/plans", "/faqs", "/technical")})
        self.assertEqual({r["scope"] for r in catalog_requests}, {"catalog:read"})
        run = SyncRun.objects.get(source=self.source, kind=SyncKind.CATALOG)
        self.assertEqual((run.status, run.created, run.records), (SyncRun.Status.SUCCEEDED, 1, 5))

    def test_no_catalog_base_url_means_no_catalog_request(self):
        self.source.catalog_base_url = ""
        self.source.save()
        run_due(client_factory=lambda source: self.make_client(source))
        self.assertFalse(any(r["path"].startswith(CATALOG_PREFIX) for r in self.producer.requests))
        self.assertFalse(ProductCatalog.objects.exists())

    def test_a_resync_counts_changes_and_replaces_the_replica(self):
        with self.make_client() as client:
            sync_catalog(self.source, client)
            sync_catalog(self.source, client)
            self.producer.catalog["/plans"]["items"][0]["prices"][0]["amount"] = "9900.00"
            sync_catalog(self.source, client)
        runs = list(SyncRun.objects.filter(kind=SyncKind.CATALOG).order_by("started_at").values_list("created", "skipped", "updated"))
        self.assertEqual(runs, [(1, 0, 0), (0, 1, 0), (0, 0, 1)])
        self.assertEqual(ProductCatalog.objects.get().plans[0]["prices"][0]["amount"], "9900.00")

    def test_an_off_contract_answer_fails_the_run_and_keeps_the_replica(self):
        with self.make_client() as client:
            sync_catalog(self.source, client)
            self.producer.catalog["/features"]["items"][0]["status"] = "secret"
            with self.assertRaises(Exception):
                sync_catalog(self.source, client)
        failed = SyncRun.objects.filter(kind=SyncKind.CATALOG, status=SyncRun.Status.FAILED).get()
        self.assertEqual(failed.error_code, "invalid_response")
        self.assertEqual(ProductCatalog.objects.get().features[1]["status"], "available")

    def test_a_link_that_is_not_http_is_refused(self):
        self.producer.catalog["/product"]["app_url"] = "javascript:alert(1)"
        with self.make_client() as client, self.assertRaises(Exception):
            sync_catalog(self.source, client)
        self.assertFalse(ProductCatalog.objects.exists())

    def test_a_catalog_of_another_product_is_refused(self):
        self.producer.catalog["/product"]["slug"] = "terracore"
        with self.make_client() as client, self.assertRaises(Exception):
            sync_catalog(self.source, client)
        self.assertEqual(SyncRun.objects.get(kind=SyncKind.CATALOG).error_code, "product_mismatch")

    def test_a_catalog_host_outside_the_allowlist_is_never_called(self):
        self.source.catalog_base_url = "https://evil.test/internal/catalog/v1"
        self.source.save()
        with self.make_client() as client, self.assertRaises(Exception):
            sync_catalog(self.source, client)
        self.assertFalse(any(r["path"].startswith(CATALOG_PREFIX) for r in self.producer.requests))
        self.assertEqual(SyncRun.objects.get(kind=SyncKind.CATALOG).error_code, "destination_not_allowed")

    def test_product_detail_serves_the_catalog_replica(self):
        product = Product.objects.create(name="Mikairo", description="Habits")
        self.source.product = product
        self.source.save()
        with self.make_client() as client:
            sync_catalog(self.source, client)
        owner = make_user("owner", "os-owner")
        http = HttpClient()
        sign_in_verified(http, owner)
        body = http.get(f"/api/v1/products/{product.pk}/").json()
        catalog = body["snapshot"]["catalog"]
        self.assertEqual(catalog["product"]["support_email"], "hola@mikairo.test")
        self.assertEqual(len(catalog["plans"]), 1)
        self.assertEqual(catalog["faqs"][0]["question"]["en"], "Does it work offline?")


class ProductActivitySnapshotTests(ProducerTestCase):
    def test_activity_serves_the_replica_fields_and_a_trend_oldest_first(self):
        from datetime import date

        from integrations.models import ActivityDaily

        product = Product.objects.create(name="Mikairo", description="Habits")
        self.source.product = product
        self.source.capabilities = ["accounts", "events", "activity"]
        self.source.save()
        for day, dau in ((1, 3), (2, 5)):
            ActivityDaily.objects.create(
                source=self.source, date=date(2026, 11, day), registered_users=10, new_users=1,
                active_users_1d=dau, active_users_7d=7, active_users_30d=9, active_accounts_30d=None,
            )
        http = HttpClient()
        sign_in_verified(http, make_user("owner", "os-owner"))
        snapshot = http.get(f"/api/v1/products/{product.pk}/").json()["snapshot"]
        self.assertEqual(snapshot["activity"]["date"], "2026-11-02")
        self.assertEqual(snapshot["activity"]["active_users_1d"], 5)
        self.assertEqual(snapshot["activity"]["registered_users"], 10)
        self.assertEqual([row["date"] for row in snapshot["activity_trend"]], ["2026-11-01", "2026-11-02"])
