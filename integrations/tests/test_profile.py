"""Commercial profile replica (`/profile`, contract 1.1.0)."""

from unittest.mock import patch

from django.test import Client as HttpClient

from integrations.client import ProducerError
from integrations.models import ProductProfile, SyncKind, SyncRun
from integrations.scheduler import run_due
from integrations.sync import sync_profile
from os_ui.models import Product
from os_ui.tests import make_user, sign_in_verified

from .fakes import ProducerTestCase
from .test_contract_and_views import load_contract, mismatches


class ProfileSyncTests(ProducerTestCase):
    def advertise(self):
        self.producer.meta["contract_version"] = "1.1.0"
        self.producer.meta["capabilities"] = ["accounts", "events", "activity", "profile"]

    def test_profile_is_pulled_when_advertised_and_matches_the_contract(self):
        self.advertise()
        run_due(client_factory=lambda source: self.make_client(source))
        profile = ProductProfile.objects.get(source=self.source)
        self.assertEqual(profile.commercial_status, "beta")
        self.assertIs(profile.in_production, False)
        self.assertEqual(profile.environments[0]["app_url"], "https://app.mikairo.test")
        self.assertEqual(profile.clients[0]["name"], "Pilot Co")
        self.assertTrue(SyncRun.objects.filter(source=self.source, kind=SyncKind.PROFILE, status=SyncRun.Status.SUCCEEDED, created=1).exists())
        doc = load_contract()
        schema = doc["paths"]["/profile"]["get"]["responses"]["200"]["content"]["application/json"]["schema"]
        bodies = [body for path, body in self.producer.responses if path == "/profile"]
        self.assertEqual(len(bodies), 1)
        self.assertEqual(mismatches(doc, schema, bodies[0], "/profile"), [])
        self.assertEqual({r["scope"] for r in self.producer.requests if r["path"] == "/profile"}, {"commercial.meta:read"})

    def test_a_producer_without_the_capability_is_never_asked(self):
        run_due(client_factory=lambda source: self.make_client(source))
        self.assertNotIn("/profile", {r["path"] for r in self.producer.requests})
        self.assertFalse(ProductProfile.objects.exists())

    def test_a_resync_replaces_the_profile_and_counts_changes(self):
        self.advertise()
        self.source.capabilities = self.producer.meta["capabilities"]
        self.source.save()
        with self.make_client() as client:
            sync_profile(self.source, client)
            sync_profile(self.source, client)
            self.producer.profile["commercial_status"] = "live"
            self.producer.profile["in_production"] = True
            sync_profile(self.source, client)
        runs = list(SyncRun.objects.filter(kind=SyncKind.PROFILE).order_by("started_at").values_list("created", "skipped", "updated"))
        self.assertEqual(runs, [(1, 0, 0), (0, 1, 0), (0, 0, 1)])
        profile = ProductProfile.objects.get(source=self.source)
        self.assertEqual((profile.commercial_status, profile.in_production), ("live", True))

    def test_an_off_contract_profile_fails_the_run_and_keeps_the_replica(self):
        self.advertise()
        with self.make_client() as client:
            sync_profile(self.source, client)
        bad_values = [
            ("links", [{"kind": "repository", "label": "x", "url": "javascript:alert(1)"}]),
            ("commercial_status", "soon"),
            ("environments", [{"name": "qa", "app_url": None, "docs_url": None, "api_url": None}]),
            ("product", "terracore"),
            ("in_production", "yes"),
        ]
        for key, value in bad_values:
            with self.subTest(key=key):
                original = self.producer.profile[key]
                self.producer.profile[key] = value
                with self.make_client() as client, self.assertRaises(ProducerError):
                    sync_profile(self.source, client)
                self.producer.profile[key] = original
                self.assertEqual(ProductProfile.objects.get(source=self.source).commercial_status, "beta")
        self.assertEqual(SyncRun.objects.filter(kind=SyncKind.PROFILE, status=SyncRun.Status.FAILED).count(), len(bad_values))

    def test_the_product_api_serves_the_replica(self):
        self.advertise()
        product = Product.objects.create(name="Mi Kairo", description="Habits")
        self.source.product = product
        self.source.save()
        run_due(client_factory=lambda source: self.make_client(source))
        http = HttpClient()
        sign_in_verified(http, make_user("viewer", "os-viewer"))
        body = http.get(f"/api/v1/products/{product.pk}/").json()
        profile = body["snapshot"]["profile"]
        self.assertEqual(profile["value_proposition"], "Build habits that last.")
        self.assertEqual(profile["links"][0]["kind"], "repository")
        self.assertNotIn("profile", body["snapshot"]["unsupported"])

    def test_an_on_demand_refresh_pulls_the_profile(self):
        self.advertise()
        product = Product.objects.create(name="Mi Kairo", description="Habits")
        self.source.product = product
        self.source.save()
        run_due(client_factory=lambda source: self.make_client(source))
        self.producer.profile["commercial_status"] = "live"
        http = HttpClient()
        sign_in_verified(http, make_user("refresher", "os-viewer"))
        with patch("api.views.ProducerClient", side_effect=lambda source, **kwargs: self.make_client(source)):
            self.assertTrue(http.post(f"/api/v1/products/{product.pk}/refresh/").json()["refreshed"])
        self.assertEqual(ProductProfile.objects.get(source=self.source).commercial_status, "live")
