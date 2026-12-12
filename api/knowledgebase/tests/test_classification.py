from unittest import mock

from django.test import override_settings

from governance.models import Membership
from infra.models import Alert
from knowledgebase import actions, services
from knowledgebase.models import Entry
from orchestration import claude, knowledge
from orchestration.models import KnowledgeDocument
from orchestration.tests.test_orchestration import FakeClaude, worker

from knowledgebase.tests.test_knowledgebase import JSON, KnowledgeBase

DEPLOY = "github:lumina-w/okroot-back/docs/deploy.md"


class ClassificationTests(KnowledgeBase):
    def test_sync_tags_entries_from_their_source(self):
        KnowledgeDocument.objects.create(repository="lumina-w/luminaw-os-back", path="api/docs/lumina-w/commercial/pricing.md", kind="docs", sha="3", title="Pricing", content="Plans are billed monthly.")
        services.sync()
        tags = {entry.ref: (entry.departments, entry.company_wide) for entry in Entry.objects.all()}
        self.assertEqual(tags[DEPLOY], (["engineering"], False))
        self.assertEqual(tags["github:lumina-w/luminaw-os-back/docs/lumina-w/commercial/pricing.md"], (["commercial"], False))
        self.assertEqual(tags["handbook:vacations"], ([], True))
        self.assertEqual(tags["adr:1"], (["engineering"], False))
        self.assertEqual(list(services.unclassified().values_list("title", flat=True)), ["Refund a customer"])

    def test_the_owners_classification_survives_every_sync(self):
        response = self.client.patch(f"/api/v1/knowledge/entries/{Entry.objects.get(ref=DEPLOY).pk}/", {"departments": ["operations"], "sensitivity": "confidential"}, content_type=JSON)
        self.assertEqual(response.status_code, 200)
        KnowledgeDocument.objects.filter(path="docs/deploy.md").update(content="Deploys changed.", sha="9")
        services.sync()
        entry = Entry.objects.get(ref=DEPLOY)
        self.assertEqual((entry.departments, entry.sensitivity, entry.content), (["operations"], "confidential", "Deploys changed."))

    def test_unclassified_entries_are_listed_and_raise_one_alert(self):
        self.assertEqual(services.check_classification(), 1)
        self.assertTrue(Alert.objects.filter(key="knowledge-unclassified", resolved_at=None).exists())
        listed = self.client.get("/api/v1/knowledge/entries/?unclassified=true").json()
        self.assertEqual([row["title"] for row in listed], ["Refund a customer"])
        self.assertEqual(self.client.patch(f"/api/v1/knowledge/entries/{listed[0]['id']}/", {"departments": ["finance", "finance"]}, content_type=JSON).json()["departments"], ["finance"])
        self.assertEqual(self.client.patch(f"/api/v1/knowledge/entries/{listed[0]['id']}/", {"departments": ["nowhere"]}, content_type=JSON).status_code, 400)
        self.assertEqual(services.check_classification(), 0)
        self.assertFalse(Alert.objects.filter(key="knowledge-unclassified", resolved_at=None).exists())
        finance = {row["title"] for row in self.client.get("/api/v1/knowledge/entries/?department=finance").json()}
        self.assertEqual(finance, {"Refund a customer", "Vacations"})  # company-wide entries belong to every department


@override_settings(ANTHROPIC_API_KEY="test-key")
class SensitivityTests(KnowledgeBase):
    def setUp(self):
        super().setUp()
        Entry.objects.filter(title="Refund a customer").update(sensitivity="confidential", departments=["finance"])
        Entry.objects.filter(ref="handbook:vacations").update(sensitivity="owner")
        self.dev = self._make_user("dev", "os-development", products=[self.product], sections=["technical"])
        Membership.objects.filter(user=self.dev).update(departments=["engineering"])

    def titles(self, query):
        return {row["title"] for row in self.client.get(f"/api/v1/knowledge/search/?q={query}").json()}

    def test_people_outside_its_departments_never_reach_a_confidential_entry(self):
        self.login(self.dev)
        self.assertEqual(self.titles("refund customer"), set())
        self.assertEqual(self.titles("vacations"), set())
        listed = {row["title"] for row in self.client.get("/api/v1/knowledge/entries/").json()}
        self.assertNotIn("Refund a customer", listed)
        self.assertIn("Deploy", listed)
        Membership.objects.filter(user=self.dev).update(departments=["engineering", "finance"])
        self.dev._os_access = None
        self.assertEqual(self.titles("refund customer"), {"Refund a customer"})
        self.assertEqual(self.titles("vacations"), set())  # owner-only stays the owner's

    def test_the_agent_is_never_given_a_passage_the_person_could_not_open(self):
        worker(self.owner, "Librarian", "knowledge")
        self.login(self.dev)
        fake = FakeClaude(actions.Keywords(keywords=["refund", "reembolso", "invoice"]), actions.Answer(answer="Not covered.", citations=[], answered=False))
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=fake):
            response = self.post("/api/v1/knowledge/ask/", {"question": "How do I refund a customer?"})
        self.assertEqual(response.status_code, 201)
        prompts = " ".join(str(call["messages"]) for call in fake.calls)
        self.assertNotIn("Issue the refund from the payment provider", prompts)

    def test_the_owner_reads_everything(self):
        self.login(self.owner)
        self.assertEqual(self.titles("refund customer"), {"Refund a customer"})
        self.assertEqual(self.titles("vacations"), {"Vacations"})


class AgentContextTests(KnowledgeBase):
    def test_agents_read_the_one_index_without_confidential_entries(self):
        Entry.objects.filter(title="Refund a customer").update(sensitivity="confidential", departments=["finance"])
        context = knowledge.context_for(self.product, query="vacations refund money")
        self.assertIn("## Deploy (github:lumina-w/okroot-back/docs/deploy.md)", context)  # the product's own entries first
        self.assertIn("Request vacations two weeks ahead.", context)  # the handbook reaches agents now
        self.assertIn("Store money in minor units", context)
        self.assertNotIn("Issue the refund", context)

    def test_text_that_leaves_the_company_reads_product_docs_only(self):
        context = knowledge.context_for(self.product, query="vacations deploys", sources=[Entry.Source.GITHUB])
        self.assertIn("Production deploys need the owner's approval", context)
        self.assertNotIn("Request vacations", context)
