from api.tests import APITestCaseBase
from governance.models import ChangeRecord

from handbook.models import HandbookArticle, HandbookSection


class HandbookAPITests(APITestCaseBase):
    """Every OS member reads the handbook; only the owner writes it, and each write is logged."""

    def setUp(self):
        super().setUp()
        self.section = HandbookSection.objects.create(slug="the-os", title_en="The OS", title_es="El OS", position=1)
        self.article = HandbookArticle.objects.create(
            section=self.section,
            slug="what-it-is",
            title_en="What it is",
            title_es="Qué es",
            body_en="One place.\n\nFor everyone.",
            body_es="Un solo lugar.\n\nPara todos.",
            module="crm",
        )

    def test_any_member_reads_the_contents_and_an_article(self):
        self._make_user("reader", "os-read-only", sections=["catalog"])
        sections = self.client.get("/api/v1/handbook/sections/").json()
        self.assertEqual([s["slug"] for s in sections], ["the-os"])
        self.assertEqual(sections[0]["articles"][0]["slug"], "what-it-is")
        self.assertNotIn("body_en", sections[0]["articles"][0])
        article = self.client.get("/api/v1/handbook/articles/what-it-is/").json()
        self.assertEqual(article["body_es"], "Un solo lugar.\n\nPara todos.")

    def test_module_filter_lists_that_modules_help(self):
        self._make_user("reader", "os-read-only")
        self.assertEqual(len(self.client.get("/api/v1/handbook/articles/?module=crm").json()), 1)
        self.assertEqual(self.client.get("/api/v1/handbook/articles/?module=sales").json(), [])

    def test_anonymous_and_unverified_users_are_refused(self):
        self.assertEqual(self.client.get("/api/v1/handbook/sections/").status_code, 403)
        self._make_user("unverified", "os-read-only", verified=False)
        self.assertEqual(self.client.get("/api/v1/handbook/sections/").status_code, 403)

    def test_collaborators_cannot_write_even_with_change_requests(self):
        self._make_user("dev", "os-development", can_request=True)
        response = self.client.patch("/api/v1/handbook/articles/what-it-is/", {"title_en": "X"}, content_type="application/json")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(self.client.post("/api/v1/handbook/sections/", {}, content_type="application/json").status_code, 403)

    def test_owner_writes_are_logged(self):
        owner = self._make_user("owner", "os-owner")
        created = self.client.post(
            "/api/v1/handbook/sections/",
            {"slug": "processes", "title_en": "Processes", "title_es": "Procesos", "position": 2},
            content_type="application/json",
        )
        self.assertEqual(created.status_code, 201)
        self.client.patch("/api/v1/handbook/articles/what-it-is/", {"title_en": "What the OS is"}, content_type="application/json")
        create, update = ChangeRecord.objects.order_by("pk")
        self.assertEqual((create.actor, create.action, create.object_type), (owner, "create", "handbook-sections"))
        self.assertEqual(update.changes["title_en"], {"before": "What it is", "after": "What the OS is"})

    def test_a_section_with_articles_cannot_be_deleted(self):
        self._make_user("owner", "os-owner")
        response = self.client.delete(f"/api/v1/handbook/sections/{self.section.pk}/")
        self.assertEqual(response.status_code, 409)
        self.assertTrue(HandbookSection.objects.filter(pk=self.section.pk).exists())
