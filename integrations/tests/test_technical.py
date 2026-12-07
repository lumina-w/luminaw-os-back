"""Technical profile replica and writes through the producer (mikairo-back ADR 0017)."""

from django.test import Client as HttpClient

from governance.models import ChangeRecord
from infra.models import Environment, Resource
from integrations.models import ProductCatalog
from integrations.sync import sync_catalog, update_technical
from os_ui.models import Product
from os_ui.tests import make_user, sign_in_verified

from integrations.tests.fakes import CATALOG_PREFIX, ProducerTestCase, stamp
from integrations.tests.test_catalog import CATALOG_URL


class TechnicalTestCase(ProducerTestCase):
    def setUp(self):
        super().setUp()
        self.product = Product.objects.create(name="Mikairo", description="Habits")
        self.source.catalog_base_url = CATALOG_URL
        self.source.product = self.product
        self.source.save()

    def sync(self):
        with self.make_client() as client:
            sync_catalog(self.source, client)


class TechnicalSyncTests(TechnicalTestCase):
    def test_the_technical_profile_is_replicated(self):
        self.sync()
        technical = ProductCatalog.objects.get().technical
        self.assertEqual(technical["commercial_status"], "beta")
        self.assertEqual(technical["repositories"][0]["name"], "mikairo-front")
        self.assertEqual(technical["runtime"]["postgresql"], "17.2")

    def test_a_producer_without_the_technical_resource_still_syncs_the_catalog(self):
        del self.producer.catalog["/technical"]
        self.sync()
        catalog = ProductCatalog.objects.get()
        self.assertEqual(catalog.technical, {})
        self.assertEqual(catalog.faqs[0]["code"], "offline")

    def test_an_off_contract_technical_profile_fails_the_sync(self):
        self.producer.catalog["/technical"]["surfaces"][0]["environment"] = "moon"
        with self.make_client() as client, self.assertRaises(Exception):
            sync_catalog(self.source, client)
        self.assertFalse(ProductCatalog.objects.exists())

    def test_surfaces_become_monitored_resources_and_follow_the_producer(self):
        manual = Resource.objects.create(product=self.product, kind=Resource.Kind.SERVER, name="VPS")
        self.sync()
        resources = {r.catalog_key: r for r in Resource.objects.filter(product=self.product).exclude(catalog_key="")}
        self.assertEqual(set(resources), {"app_prod", "landing_stg"})
        app = resources["app_prod"]
        self.assertEqual((app.environment, app.provider, app.url, app.identifier), (Environment.PRODUCTION, Resource.Provider.HOSTINGER, "https://app.mikairo.test/health", "mikairo-production-nginx"))
        self.assertEqual(resources["landing_stg"].provider, Resource.Provider.VERCEL)

        self.producer.catalog["/technical"]["surfaces"] = self.producer.catalog["/technical"]["surfaces"][:1]
        self.producer.catalog["/technical"]["surfaces"][0]["label"] = "Web app"
        self.sync()
        kept = Resource.objects.filter(product=self.product).exclude(catalog_key="")
        self.assertEqual([(r.catalog_key, r.name) for r in kept], [("app_prod", "Web app")])
        self.assertTrue(Resource.objects.filter(pk=manual.pk).exists())


class TechnicalWriteTests(TechnicalTestCase):
    def test_a_write_goes_to_the_producer_with_the_write_scope_and_the_replica_stamp(self):
        self.sync()
        with self.make_client() as client:
            technical = update_technical(self.source, client, {"commercial_status": "live"})
        self.assertEqual(technical["commercial_status"], "live")
        self.assertEqual(ProductCatalog.objects.get().technical["updated_at"], stamp(30))
        write = [r for r in self.producer.requests if r["scope"] == "catalog:write"]
        self.assertEqual([r["path"] for r in write], [f"{CATALOG_PREFIX}/technical"])
        self.assertEqual(write[0]["headers"]["if-unmodified-since"], stamp(29))

    def test_a_stale_replica_gets_a_conflict(self):
        self.sync()
        self.producer.catalog["/technical"]["updated_at"] = stamp(30, 13)
        with self.make_client() as client, self.assertRaises(Exception) as caught:
            update_technical(self.source, client, {"commercial_status": "live"})
        self.assertEqual(caught.exception.status, 409)
        self.assertEqual(ProductCatalog.objects.get().technical["commercial_status"], "beta")

    def test_unknown_fields_never_reach_the_producer(self):
        with self.make_client() as client, self.assertRaises(ValueError):
            update_technical(self.source, client, {"runtime": {}})
        self.assertEqual(self.producer.patches, [])


class TechnicalEndpointTests(TechnicalTestCase):
    def setUp(self):
        super().setUp()
        self.sync()
        self.http = HttpClient()
        sign_in_verified(self.http, make_user("owner", "os-owner"))
        self.url = f"/api/v1/products/{self.product.pk}/technical/"

    def patch(self, body, http=None):
        from unittest import mock

        with mock.patch("api.views.ProducerClient", side_effect=lambda source: self.make_client(source)):
            return (http or self.http).patch(self.url, body, content_type="application/json")

    def test_the_owner_edits_the_profile_and_the_change_is_recorded(self):
        response = self.patch({"links": [{"kind": "support", "label": "Help", "url": "https://help.mikairo.test"}]})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["links"][0]["label"], "Help")
        change = ChangeRecord.objects.get(object_type="product-technical")
        self.assertEqual(change.product_id, self.product.pk)
        detail = self.http.get(f"/api/v1/products/{self.product.pk}/").json()
        self.assertEqual(detail["snapshot"]["catalog"]["technical"]["links"][0]["label"], "Help")

    def test_producer_validation_errors_come_back_by_field(self):
        self.producer.reject_patch = {"surfaces[0].repository": [{"message": "Unknown repository.", "code": "invalid"}]}
        response = self.patch({"surfaces": []})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["errors"], {"surfaces[0].repository": ["Unknown repository."]})
        self.assertFalse(ChangeRecord.objects.filter(object_type="product-technical").exists())

    def test_unknown_fields_are_refused_before_any_call(self):
        response = self.patch({"runtime": {"python": "2"}})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.producer.patches, [])

    def test_a_product_without_a_catalog_source_answers_conflict(self):
        self.source.catalog_base_url = ""
        self.source.save()
        self.assertEqual(self.patch({"commercial_status": "live"}).status_code, 409)

    def test_only_the_owner_writes(self):
        http = HttpClient()
        sign_in_verified(http, make_user("reader", "os-read-only"))
        self.assertEqual(self.patch({"commercial_status": "live"}, http).status_code, 403)
        self.assertEqual(self.producer.patches, [])
