from datetime import timedelta
from unittest import mock

from django.test import override_settings
from django.utils import timezone

from engineering.models import ArchitectureProposal
from engineering.tests.test_engineering import PlatformBase
from handbook.models import HandbookArticle, HandbookSection
from infra.models import Alert
from knowledgebase import actions, services, text
from knowledgebase.models import Entry, Question
from orchestration import claude
from orchestration.models import KnowledgeDocument
from orchestration.tests.test_orchestration import FakeClaude, worker
from os_ui.models import ProcessGuide, ProcessStep, Product

JSON = "application/json"


class KnowledgeBase(PlatformBase):
    def setUp(self):
        super().setUp()
        KnowledgeDocument.objects.create(repository="lumina-w/okroot-back", path="docs/deploy.md", kind="docs", sha="1", title="Deploy", content="Deploys go through the cd workflow.\n\nProduction deploys need the owner's approval and a backup first.")
        KnowledgeDocument.objects.create(repository="lumina-w/okroot-back", path="docs/adr/0002-money.md", kind="docs", sha="2", title="Money", content="Store money in minor units with the currency.")
        section = HandbookSection.objects.create(slug="ops", title_en="Operations", title_es="Operaciones")
        HandbookArticle.objects.create(section=section, slug="vacations", title_en="Vacations", title_es="Vacaciones", body_en="Request vacations two weeks ahead.", body_es="Pide las vacaciones con dos semanas de anticipación.")
        guide = ProcessGuide.objects.create(title="Refund a customer", when_to_use="When a customer asks for a refund.")
        ProcessStep.objects.create(guide=guide, position=1, content="Check the invoice is paid.")
        ProcessStep.objects.create(guide=guide, position=2, content="Issue the refund from the payment provider and record it.")
        ArchitectureProposal.objects.create(title="Queues", request="Background work", decision="Use procrastinate on PostgreSQL", status="accepted", adr_number=1, created_by=self.owner, decided_at=timezone.now())
        ArchitectureProposal.objects.create(title="Draft only", request="x", status="draft", created_by=self.owner)
        self.result = services.sync()


class IndexAndSearchTests(KnowledgeBase):
    def test_every_source_is_indexed_with_its_kind_and_product(self):
        self.assertEqual(self.result["entries"], 5)
        kinds = dict(Entry.objects.values_list("ref", "kind"))
        self.assertEqual(kinds["github:lumina-w/okroot-back/docs/adr/0002-money.md"], "adr")
        self.assertEqual((kinds["handbook:vacations"], kinds["adr:1"]), ("handbook", "adr"))
        self.assertEqual(Entry.objects.get(ref="github:lumina-w/okroot-back/docs/deploy.md").product, self.product)
        self.assertEqual(services.sync()["changed"], 0)
        KnowledgeDocument.objects.filter(path="docs/adr/0002-money.md").delete()
        self.assertEqual(services.sync()["removed"], 2)  # the entry and its passage

    def test_search_ranks_passages_and_folds_accents_and_plurals(self):
        self.assertEqual(text.terms("Políticas de Reembolsos"), ["politica", "reembolso"])
        hits = self.client.get("/api/v1/knowledge/search/?q=refunds for customers").json()
        self.assertEqual(hits[0]["title"], "Refund a customer")
        self.assertEqual(self.client.get("/api/v1/knowledge/search/?q=anticipación vacaciones").json()[0]["title"], "Vacations")
        self.assertEqual(self.client.get("/api/v1/knowledge/search/?q=zzzz").json(), [])

    def test_people_see_their_products_and_company_wide_entries(self):
        other = Product.objects.create(name="Other", description="x")
        Entry.objects.filter(ref="handbook:vacations").update(product=other)
        dev = self._make_user("dev", "os-development", products=[self.product], sections=["technical"])
        self.login(dev)
        titles = {row["title"] for row in self.client.get("/api/v1/knowledge/entries/").json()}
        self.assertIn("Deploy", titles)
        self.assertIn("Refund a customer", titles)
        self.assertNotIn("Vacations", titles)
        self.assertEqual(self.client.get("/api/v1/knowledge/search/?q=vacations").json(), [])
        self.assertEqual(self.post("/api/v1/knowledge/entries/", {"kind": "policy", "title": "x", "content": "y"}).status_code, 403)


class ManualEntriesAndFreshnessTests(KnowledgeBase):
    def test_the_owner_writes_policies_and_synced_entries_change_only_at_their_source(self):
        created = self.post("/api/v1/knowledge/entries/", {"kind": "policy", "title": "Data retention policy", "content": "Customer data is kept five years after the contract ends.", "review_every_days": 365})
        self.assertEqual((created.status_code, created.json()["source"], created.json()["ref"]), (201, "manual", f"manual:{created.json()['id']}"))
        self.assertEqual(self.client.get("/api/v1/knowledge/search/?q=retention").json()[0]["title"], "Data retention policy")
        synced = Entry.objects.get(ref="handbook:vacations")
        self.assertEqual(self.client.patch(f"/api/v1/knowledge/entries/{synced.pk}/", {"content": "x"}, content_type=JSON).status_code, 400)
        self.assertEqual(self.client.patch(f"/api/v1/knowledge/entries/{synced.pk}/", {"owner": self.owner.pk}, content_type=JSON).status_code, 200)
        self.assertEqual(self.client.delete(f"/api/v1/knowledge/entries/{synced.pk}/").status_code, 400)
        services.sync()
        self.assertTrue(Entry.objects.filter(title="Data retention policy").exists())

    def test_entries_past_their_review_raise_one_alert_that_clears_when_reviewed(self):
        Entry.objects.update(source_updated_at=timezone.now() - timedelta(days=400))
        self.assertEqual(services.check_freshness(), 5)
        self.assertTrue(Alert.objects.filter(key="knowledge-freshness", resolved_at=None).exists())
        self.assertEqual(len(self.client.get("/api/v1/knowledge/entries/?stale=true").json()), 5)
        for entry in Entry.objects.all():
            self.post(f"/api/v1/knowledge/entries/{entry.pk}/reviewed/")
        self.assertEqual(services.check_freshness(), 0)
        self.assertFalse(Alert.objects.filter(key="knowledge-freshness", resolved_at=None).exists())


@override_settings(ANTHROPIC_API_KEY="test-key")
class AnswerTests(KnowledgeBase):
    def setUp(self):
        super().setUp()
        worker(self.owner, "Librarian", "knowledge")

    def ask(self, *answers, question="How do production deploys work?"):
        fake = FakeClaude(*answers)
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=fake):
            return self.post("/api/v1/knowledge/ask/", {"question": question}), fake

    def test_the_agent_answers_with_cited_internal_sources(self):
        response, fake = self.ask(actions.Answer(answer="They need the owner's approval and a backup first [1].", citations=[1], answered=True))
        self.assertEqual(response.status_code, 201)
        body = response.json()
        self.assertEqual((body["answered"], body["citations"][0]["title"]), (True, "Deploy"))
        prompt = fake.calls[-1]["messages"][0]["content"]
        self.assertIn("[1] Deploy", prompt)
        self.assertIn("Never use outside knowledge", prompt)

    def test_an_answer_citing_a_source_it_was_not_given_is_refused(self):
        response, _ = self.ask(actions.Answer(answer="Trust me [9].", citations=[9], answered=True))
        self.assertEqual((response.status_code, response.json()["detail"]), (409, "The answer cited a source it was not given."))
        response, _ = self.ask(actions.Answer(answer="Trust me.", citations=[], answered=True))
        self.assertEqual(response.status_code, 409)
        self.assertEqual(Question.objects.count(), 0)

    def test_few_hits_expand_the_search_with_the_agents_keywords(self):
        response, fake = self.ask(
            actions.Keywords(keywords=["refund", "reembolso"]),
            actions.Answer(answer="Check the invoice, then refund it [1].", citations=[1], answered=True),
            question="¿Cómo devuelvo el dinero a un cliente?",
        )
        self.assertEqual(len(fake.calls), 2)
        self.assertEqual(response.json()["citations"][0]["title"], "Refund a customer")

    def test_without_sources_the_agent_says_so(self):
        response, _ = self.ask(actions.Keywords(keywords=[]), actions.Answer(answer="The internal sources do not cover it.", citations=[], answered=False), question="Who won the 1998 world cup?")
        self.assertEqual((response.status_code, response.json()["answered"]), (201, False))
