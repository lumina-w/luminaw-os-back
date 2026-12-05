from datetime import date, timedelta

from django.utils import timezone

from engineering.models import Deployment, Release
from engineering.tests.test_engineering import PlatformBase
from integrations.models import ActivityDaily, ExternalAccount, ProductCatalog, ProductSource
from os_ui.models import Product
from product_intel import services


class ProductIntelBase(PlatformBase):
    def setUp(self):
        super().setUp()
        self.source = ProductSource.objects.create(slug="okroot", name="OKRoot", product=self.product, base_url="https://okroot.example/internal/commercial/v1")
        ProductCatalog.objects.create(source=self.source, plans=[{"code": "pro"}, {"code": "free"}], features=[{"key": "finance"}, {"key": "scanner"}, {"key": "habits"}])
        today = timezone.localdate()
        self.today = today
        ActivityDaily.objects.create(source=self.source, date=today - timedelta(days=1), registered_users=180, new_users=2, active_users_1d=20, active_users_7d=50, active_users_30d=80, active_accounts_30d=40)
        ActivityDaily.objects.create(
            source=self.source, date=today, registered_users=200, new_users=5, active_users_1d=30, active_users_7d=60, active_users_30d=120, active_accounts_30d=50,
            features=[{"key": "finance", "active_accounts_30d": 25, "events_1d": 90}, {"key": "scanner", "active_accounts_30d": 10}],
        )
        now = timezone.now()
        this_month = now.replace(day=1, hour=12)
        accounts = [("a1", "active", "active", "pro", this_month), ("a2", "active", "canceled", "pro", this_month), ("a3", "active", "active", "free", this_month), ("a4", "inactive", "active", "free", this_month), ("a5", "active", "active", "pro", this_month - timedelta(days=40))]
        for external_id, status, subscription, plan, created in accounts:
            ExternalAccount.objects.create(source=self.source, external_id=external_id, account_type="company", status=status, current_subscription_status=subscription, current_plan_code=plan, source_created_at=created, source_updated_at=now)


class ProductIntelligenceTests(ProductIntelBase):
    def test_users_adoption_and_retention_match_the_hand_computed_values(self):
        intel = self.client.get(f"/api/v1/product-intel/{self.product.pk}/").json()
        self.assertEqual((intel["plans"], intel["features"]), (2, 3))
        users = intel["users"]
        self.assertEqual((users["registered"], users["active_30d"], users["inactive_30d"]), (200, 120, 80))
        self.assertEqual((users["stickiness"], users["active_share"]), (0.25, 0.6))  # 30 / 120 and 120 / 200
        self.assertEqual(intel["feature_adoption"][0], {"key": "finance", "active_accounts_30d": 25, "events_1d": 90, "adoption": 0.5})
        self.assertEqual(intel["feature_adoption"][1]["adoption"], 0.2)  # 10 / 50
        self.assertEqual(intel["accounts"], {"total": 5, "active": 4, "inactive": 1, "canceled_subscriptions": 1, "by_plan": {"free": 1, "pro": 3}})
        current = intel["retention"][-1]
        self.assertEqual((current["accounts"], current["retained"], current["rate"]), (4, 2, 0.5))  # a2 canceled, a4 inactive
        self.assertEqual(len(intel["retention"]), services.COHORT_MONTHS)
        self.assertEqual([row["mau"] for row in intel["trend"]], [80, 120])

    def test_versions_come_from_the_products_releases_and_deployments(self):
        Release.objects.create(repository=self.repo, tag="v2.0.0", url="https://x/2", published_at=timezone.now())
        Release.objects.create(repository=self.repo, tag="v2.1.0-rc", url="https://x/rc", prerelease=True, published_at=timezone.now())
        Deployment.objects.create(repository=self.repo, external_id=1, environment="production", ref="main", status="success", created_at=timezone.now(), updated_at=timezone.now())
        versions = self.client.get(f"/api/v1/product-intel/{self.product.pk}/").json()["versions"]
        self.assertEqual(versions["releases"]["lumina-w/okroot-back"]["tag"], "v2.0.0")
        self.assertEqual(versions["environments"][0]["environment"], "production")

    def test_a_product_without_a_source_reports_unknown_not_zero(self):
        other = Product.objects.create(name="Internal tool", description="x")
        intel = self.client.get(f"/api/v1/product-intel/{other.pk}/").json()
        self.assertEqual((intel["users"], intel["accounts"], intel["plans"]), (None, None, None))


class RoadmapTests(ProductIntelBase):
    def test_the_owner_plans_and_releases_roadmap_items(self):
        created = self.post("/api/v1/roadmap/", {"product": self.product.pk, "title": "Bank sync", "horizon": "next", "target_quarter": "2027-Q1", "status": "planned"})
        self.assertEqual(created.status_code, 201)
        self.assertEqual(self.post("/api/v1/roadmap/", {"product": self.product.pk, "title": "x", "target_quarter": "Q1 2027"}).status_code, 400)
        self.assertEqual(self.post("/api/v1/roadmap/", {"product": self.product.pk, "title": "x", "status": "released"}).status_code, 400)
        release = Release.objects.create(repository=self.repo, tag="v3.0.0", url="https://x/3", published_at=timezone.now())
        released = self.post(f"/api/v1/roadmap/{created.json()['id']}/release/", {"release": release.pk}).json()
        self.assertEqual((released["status"], released["release_tag"]), ("released", "v3.0.0"))
        self.assertEqual(self.client.get(f"/api/v1/product-intel/{self.product.pk}/").json()["roadmap"], {"released": 1})

    def test_people_read_only_their_products_and_never_write(self):
        other = Product.objects.create(name="Other", description="x")
        dev = self._make_user("dev", "os-development", products=[self.product], sections=["catalog"])
        self.login(dev)
        self.assertEqual(self.client.get(f"/api/v1/product-intel/{self.product.pk}/").status_code, 200)
        self.assertEqual(self.client.get(f"/api/v1/product-intel/{other.pk}/").status_code, 404)
        self.assertEqual([row["name"] for row in self.client.get("/api/v1/product-intel/").json()], [self.product.name])
        self.assertEqual(self.post("/api/v1/roadmap/", {"product": self.product.pk, "title": "x"}).status_code, 403)
        self.login(self._make_user("nobody", "os-commercial", products=[self.product], sections=["commercial"]))
        self.assertEqual(self.client.get("/api/v1/product-intel/").status_code, 403)
