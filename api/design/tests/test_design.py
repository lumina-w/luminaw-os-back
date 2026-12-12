from unittest import mock

from django.test import override_settings
from django.utils import timezone

from design import actions
from design.models import DesignRelease, DesignReview
from engineering.tests.test_engineering import GITHUB, PlatformBase
from hub.models import Dependency
from hub.tests.test_hub import FakeGitHub
from infra import checks
from infra.models import DesignSystem
from orchestration import claude
from orchestration.tests.test_orchestration import FakeClaude, worker


class W_UIReleases(FakeGitHub):
    def releases(self, repo, limit=30):
        return [
            {"tag_name": "v3.1.0-beta", "html_url": "https://github.com/lumina-w/w-ui/releases/3.1.0-beta", "prerelease": True, "body": "", "published_at": "2026-12-03T10:00:00Z"},
            {"tag_name": "v3.0.0", "html_url": "https://github.com/lumina-w/w-ui/releases/3.0.0", "prerelease": False, "body": "New tokens", "published_at": "2026-11-20T10:00:00Z"},
            {"tag_name": "v2.0.0", "html_url": "https://github.com/lumina-w/w-ui/releases/2.0.0", "prerelease": False, "body": "", "published_at": "2026-09-01T10:00:00Z"},
        ]


@override_settings(**GITHUB)
class CatalogTests(PlatformBase):
    def test_releases_are_kept_and_the_catalog_shows_consumers_behind(self):
        system = DesignSystem.objects.create(name="w-ui", package="@lumina-w/w-ui", repository="lumina-w/w-ui")
        Dependency.objects.create(repository=self.repo, name="@lumina-w/w-ui", version="^2.0.0")
        checks.check_design_systems(timezone.now(), client_factory=W_UIReleases)
        system.refresh_from_db()
        self.assertEqual((system.latest_version, DesignRelease.objects.count()), ("3.0.0", 3))
        release = DesignRelease.objects.get(version="3.0.0")
        change = self.post("/api/v1/design/token-changes/", {"design_system": system.pk, "release": release.pk, "token": "--color-primary", "kind": "changed", "before": "#0055ff", "after": "#1a4dff", "breaking": True})
        self.assertEqual(change.status_code, 201)
        other = DesignSystem.objects.create(name="dev-standards", package="@lumina-w/dev-standards", kind="standards")
        self.assertEqual(self.post("/api/v1/design/token-changes/", {"design_system": other.pk, "release": release.pk, "token": "x", "kind": "added"}).status_code, 400)
        row = next(item for item in self.client.get("/api/v1/design/catalog/").json() if item["name"] == "w-ui")
        self.assertEqual((row["latest_version"], len(row["releases"]), row["breaking_changes"]), ("3.0.0", 3, 1))
        self.assertEqual(row["consumers"], [{"repository": "lumina-w/okroot-back", "product": self.product.name, "version": "^2.0.0", "behind": True}])

    def test_brand_assets_per_product(self):
        self.assertEqual(self.post("/api/v1/design/assets/", {"product": self.product.pk, "kind": "logo", "name": "Primary logo", "url": "https://assets.example/logo.svg", "version": "2"}).status_code, 201)
        self.login(self.reader)
        self.assertEqual(len(self.client.get("/api/v1/design/assets/").json()), 1)
        self.login(self.seller)
        self.assertEqual(self.client.get("/api/v1/design/assets/").status_code, 403)


@override_settings(ANTHROPIC_API_KEY="test-key")
class DesignAgentTests(PlatformBase):
    def test_the_design_agent_writes_an_accessibility_review_that_the_owner_approves(self):
        worker(self.owner, "Designer", "design")
        review = self.post("/api/v1/design/reviews/", {"product": self.product.pk, "kind": "accessibility", "title": "Checkout", "request": "Checkout form with card fields"}).json()
        answer = actions.ReviewText(summary="Two issues", findings=[actions.Finding(severity="high", title="Missing labels", detail="Card fields have no label", guideline="WCAG 1.3.1")], requirements=[])
        fake = FakeClaude(answer)
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=fake):
            self.assertEqual(self.post(f"/api/v1/design/reviews/{review['id']}/draft/").json()["status"], "done")
        self.assertIn("WCAG 2.2 AA", fake.calls[0]["messages"][0]["content"])
        item = DesignReview.objects.get()
        self.assertEqual((item.status, item.findings[0]["guideline"]), ("draft", "WCAG 1.3.1"))
        approved = self.post(f"/api/v1/design/reviews/{item.pk}/approve/").json()
        self.assertEqual((approved["status"], approved["approved_by_name"]), ("approved", "Alex Rivera"))
        self.assertEqual(self.post(f"/api/v1/design/reviews/{item.pk}/draft/").status_code, 409)
        self.assertEqual(self.client.patch(f"/api/v1/design/reviews/{item.pk}/", {"summary": "x"}, content_type="application/json").status_code, 400)

    def test_a_requested_review_cannot_be_approved(self):
        review = self.post("/api/v1/design/reviews/", {"kind": "requirements", "title": "Export to CSV", "request": "Users export their invoices"}).json()
        self.assertEqual(self.post(f"/api/v1/design/reviews/{review['id']}/approve/").status_code, 409)
