import hashlib
import hmac
import json
from datetime import timedelta
from decimal import Decimal
from unittest import mock

import httpx
from django.test import override_settings
from django.utils import timezone

from commercial.tests.test_commercial import CommercialCycleBase
from governance.models import Agent
from integrations.models import ExternalAccount, ProductSource
from marketing import actions, services
from marketing.models import Campaign, ChannelMetric, ContentItem, SocialAccount
from orchestration import claude
from orchestration.tests.test_orchestration import FakeClaude, worker
from os_ui.models import Opportunity, Product
from work.models import Event, Task

SECRET = "-".join(["webhook", "test", "value"])


class MarketingBase(CommercialCycleBase):
    def setUp(self):
        super().setUp()
        self.campaign = Campaign.objects.create(name="Q4 launch", product=self.product, objective="Sign up farms", channels=["linkedin"], starts_on=timezone.localdate(), utm_campaign="q4-launch")

    def piece(self, **fields):
        defaults = {"campaign": self.campaign, "product": self.product, "channel": "linkedin", "title": "Harvest season", "brief": "Invite farms to try it"}
        return ContentItem.objects.create(**{**defaults, **fields})


class ApprovalTests(MarketingBase):
    def test_nothing_is_published_before_the_owner_approves_it(self):
        self.login(self.seller)
        created = self.post("/api/v1/marketing/content/", {"campaign": self.campaign.pk, "channel": "linkedin", "title": "Harvest season", "scheduled_for": (timezone.now() - timedelta(minutes=5)).isoformat()})
        self.assertEqual(created.status_code, 201, created.content)
        self.assertEqual(created.json()["product"], self.product.pk)
        base = f"/api/v1/marketing/content/{created.json()['id']}"
        self.assertEqual(self.post(f"{base}/submit/").json()["detail"], "Write the piece before submitting it.")
        self.client.patch(f"{base}/", {"body": "La cosecha empieza. Prueba TerraCore."}, content_type="application/json")
        self.assertEqual(self.post(f"{base}/submit/").json()["status"], "in_review")
        self.assertTrue(Event.objects.filter(name="content.submitted").exists())
        self.assertEqual(self.post(f"{base}/approve/").status_code, 403)
        self.assertEqual(services.publish_due(), 0)

        self.login(self.owner)
        self.assertEqual(self.post(f"{base}/approve/").json()["status"], "approved")
        self.assertEqual(self.client.patch(f"{base}/", {"body": "x"}, content_type="application/json").status_code, 400)
        self.assertEqual(services.publish_due(), 1)
        item = ContentItem.objects.get()
        self.assertEqual((item.status, item.publish_task.status), ("approved", Task.Status.TODO))
        self.assertEqual(services.publish_due(), 0)

        published = self.post(f"{base}/mark-published/", {"url": "https://www.linkedin.com/feed/update/1"}).json()
        self.assertEqual((published["status"], published["publish_task_status"]), ("published", "done"))

    def test_a_rejected_piece_goes_back_with_the_owners_note(self):
        item = self.piece(body="Texto", status=ContentItem.Status.IN_REVIEW)
        self.login(self.owner)
        rejected = self.post(f"/api/v1/marketing/content/{item.pk}/reject/", {"note": "Falta la llamada a la acción"}).json()
        self.assertEqual((rejected["status"], rejected["review_note"]), ("rejected", "Falta la llamada a la acción"))
        self.assertEqual(self.post(f"/api/v1/marketing/content/{item.pk}/submit/").json()["status"], "in_review")


@override_settings(MARKETING_WEBHOOK_SECRET=SECRET)
class WebhookPublishingTests(MarketingBase):
    def setUp(self):
        super().setUp()
        self.account = SocialAccount.objects.create(channel="linkedin", handle="terracore", product=self.product, publisher="webhook", webhook_url="https://hooks.example.com/publish")
        self.item = self.piece(body="Texto aprobado", social_account=self.account, status=ContentItem.Status.APPROVED, scheduled_for=timezone.now() - timedelta(minutes=1))

    def test_an_approved_piece_is_posted_signed_to_the_accounts_webhook(self):
        seen = []

        def handler(request):
            seen.append(request)
            return httpx.Response(200, json={"id": "urn:li:share:7", "url": "https://www.linkedin.com/feed/update/7"})

        with httpx.Client(transport=httpx.MockTransport(handler)) as client:
            self.assertEqual(services.publish_due(client=client), 1)
        body = seen[0].content
        expected = "sha256=" + hmac.new(SECRET.encode(), body, hashlib.sha256).hexdigest()
        self.assertEqual(seen[0].headers["X-Lumina-Signature"], expected)
        self.assertEqual((json.loads(body)["handle"], json.loads(body)["text"]), ("terracore", "Texto aprobado"))
        self.item.refresh_from_db()
        self.assertEqual((self.item.status, self.item.external_id), ("published", "urn:li:share:7"))
        self.assertTrue(Event.objects.filter(name="content.published").exists())

    def test_a_refused_post_marks_the_piece_failed_without_leaking_the_answer(self):
        with httpx.Client(transport=httpx.MockTransport(lambda request: httpx.Response(500, text="stack trace"))) as client:
            services.publish_due(client=client)
        self.item.refresh_from_db()
        self.assertEqual((self.item.status, self.item.publish_error), ("failed", "The publishing webhook did not accept the piece."))

    @override_settings(MARKETING_WEBHOOK_SECRET="")
    def test_without_a_secret_nothing_is_sent(self):
        handler = mock.Mock()
        with httpx.Client(transport=httpx.MockTransport(handler)) as client:
            services.publish_due(client=client)
        handler.assert_not_called()
        self.item.refresh_from_db()
        self.assertEqual(self.item.publish_error, "MARKETING_WEBHOOK_SECRET is not set.")


@override_settings(ANTHROPIC_API_KEY="test-key")
class MarketingAgentTests(MarketingBase):
    def setUp(self):
        super().setUp()
        self.agent = worker(self.owner, "Marketer", "marketing", autonomy_level=1)

    def ask(self, url, *answers, data=None):
        fake = FakeClaude(*answers)
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=fake):
            return self.post(url, data), fake

    def test_the_agent_drafts_and_its_draft_waits_for_approval_until_promoted(self):
        item = self.piece()
        self.login(self.seller)
        response, fake = self.ask(f"/api/v1/marketing/content/{item.pk}/draft/", actions.ContentDraft(title="Cosecha sin papeles", body="La cosecha empieza."))
        self.assertEqual(response.json()["status"], "done", response.content)
        self.assertIn("Never invent figures", fake.calls[-1]["messages"][0]["content"])
        item.refresh_from_db()
        self.assertEqual((item.status, item.drafted_by_agent, item.title), ("draft", True, "Cosecha sin papeles"))
        self.assertEqual(self.post(f"/api/v1/marketing/content/{item.pk}/submit/").json()["status"], "in_review")

        item.status = ContentItem.Status.DRAFT
        item.save()
        Agent.objects.filter(pk=self.agent.pk).update(autonomy_level=Agent.Autonomy.LIMITED)
        self.assertEqual(self.post(f"/api/v1/marketing/content/{item.pk}/submit/").json()["status"], "approved")
        self.assertTrue(self.client.get("/api/v1/marketing/overview/").json()["agent_publishes_alone"])

    def test_the_agent_proposes_the_calendar_as_ideas(self):
        self.login(self.owner)
        ideas = [actions.Idea(day_offset=0, channel="linkedin", kind="post", title="Lanzamiento", brief="Anuncio"), actions.Idea(day_offset=99, channel="blog", kind="article", title="Guía", brief="Cómo empezar")]
        response, _ = self.ask(f"/api/v1/marketing/campaigns/{self.campaign.pk}/plan/", actions.CalendarProposal(ideas=ideas), data={"weeks": 2})
        self.assertEqual(response.json()["status"], "done", response.content)
        rows = ContentItem.objects.order_by("scheduled_for")
        self.assertEqual([row.status for row in rows], ["idea", "idea"])
        self.assertEqual((timezone.localtime(rows[1].scheduled_for).date() - timezone.localdate()).days, 13)


class AttributionAndScopeTests(MarketingBase):
    def test_spend_leads_signups_and_won_value_per_campaign(self):
        today = timezone.localdate()
        ChannelMetric.objects.create(date=today, channel="linkedin", campaign=self.campaign, product=self.product, impressions=5000, clicks=250, leads=10, spend=Decimal("1000000"))
        source = ProductSource.objects.create(slug="terracore", name="TerraCore", product=self.product, base_url="https://terracore.example/internal/commercial/v1")
        now = timezone.now()
        for number, status in ((1, "active"), (2, "trialing")):
            ExternalAccount.objects.create(source=source, external_id=str(number), account_type="organization", status="active", source_created_at=now, source_updated_at=now, current_subscription_status=status, acquisition={"source": "linkedin", "medium": "social", "campaign": "q4-launch"})
        Opportunity.objects.create(party_name="Finca", product=self.product, stage=Opportunity.Stage.WON, amount=Decimal("3000000"), currency="COP", campaign=self.campaign, next_action="Onboard", follow_up_date=today)
        self.login(self.owner)
        data = self.client.get("/api/v1/marketing/attribution/").json()
        row = data["campaigns"][0]
        self.assertEqual((row["signups"], row["paying_accounts"], row["won"]), (2, 1, 1))
        self.assertEqual((row["cost_per_lead_cop"], row["cost_per_paying_account_cop"], row["return_on_spend"]), ("100000.00", "1000000.00", "3.00"))
        self.assertEqual((data["channels"][0]["click_rate"], data["signups_by_source"][0]), ("5.00", {"source": "linkedin", "signups": 2}))

    def test_people_see_their_products_and_read_only_users_cannot_write(self):
        other = Product.objects.create(name="OKRoot", description="x")
        Campaign.objects.create(name="Other", product=other, objective="x", starts_on=timezone.localdate())
        self.login(self.seller)
        self.assertEqual([row["name"] for row in self.client.get("/api/v1/marketing/campaigns/").json()], ["Q4 launch"])
        self.assertEqual(self.post("/api/v1/marketing/campaigns/", {"name": "Mine", "product": other.pk, "objective": "x", "starts_on": "2026-12-04"}).status_code, 400)
        self.assertEqual(self.post("/api/v1/marketing/accounts/", {"channel": "x", "handle": "luminaw"}).status_code, 403)
        typed = self.post("/api/v1/marketing/campaigns/", {"name": "Typed", "product": self.product.pk, "objective": "x", "starts_on": "2026-12-04", "channels": "LinkedIn, blog"})
        self.assertEqual(typed.json()["channels"], ["blog", "linkedin"])
        reader = self._make_user("reader", "os-read-only")
        self.login(reader)
        self.assertEqual(len(self.client.get("/api/v1/marketing/campaigns/").json()), 3)
        self.assertEqual(self.post("/api/v1/marketing/campaigns/", {"name": "x", "objective": "x", "starts_on": "2026-12-04"}).status_code, 403)

    def test_a_keyword_keeps_its_previous_position(self):
        self.login(self.owner)
        keyword = self.post("/api/v1/marketing/keywords/", {"keyword": "software agrícola", "product": self.product.pk}).json()
        self.post(f"/api/v1/marketing/keywords/{keyword['id']}/position/", {"position": 12})
        moved = self.post(f"/api/v1/marketing/keywords/{keyword['id']}/position/", {"position": 7}).json()
        self.assertEqual((moved["position"], moved["previous_position"], moved["change"]), (7, 12, 5))
