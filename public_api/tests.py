from uuid import uuid4
from unittest.mock import patch

from django.test import TestCase, override_settings
from django.urls import reverse

from os_ui.models import Client, CommercialRelationship, Lead, Product, PublishState, Service


@override_settings(PUBLIC_LEAD_ORIGINS={"https://landing.example": {"product": "okroot", "form_type": "waitlist", "consent_version": "v1"}}, PUBLIC_LEAD_TURNSTILE_SECRET="test-" + "secret", PUBLIC_LEAD_TURNSTILE_VERIFY_URL="https://challenges.cloudflare.com/turnstile/v0/siteverify")
class PublicLeadTests(TestCase):
    def setUp(self):
        Product.objects.create(name="Example", slug="okroot", description="Example")
        self.payload = {"submission_id": str(uuid4()), "name": "Example", "email": " TEST@EXAMPLE.COM ", "source": "/", "locale": "es", "consent": True, "bot_token": "challenge"}

    def post(self, payload=None, origin="https://landing.example"):
        return self.client.post("/api/public/v1/leads/", payload or self.payload, content_type="application/json", HTTP_ORIGIN=origin)

    @patch("public_api.views.httpx.post")
    def test_accepts_verified_submission_and_retries_only_identical_request(self, verify):
        verify.return_value.json.return_value = {"success": True, "hostname": "landing.example", "action": "lead"}
        first = self.post({**self.payload, "stage": "qualified"})
        self.assertEqual(first.status_code, 201)
        self.assertEqual(first["Access-Control-Allow-Origin"], "https://landing.example")
        self.assertEqual(Lead.objects.get().email, "test@example.com")
        self.assertEqual(Lead.objects.get().stage, Lead.Stage.NEW)
        self.assertEqual(self.post().status_code, 200)
        self.assertEqual(self.post({**self.payload, "name": "Changed"}).status_code, 409)
        self.assertEqual(verify.call_count, 1)
        self.assertEqual(Lead.objects.count(), 1)
        self.assertEqual(self.post({**self.payload, "submission_id": str(uuid4())}).status_code, 201)
        self.assertEqual(Lead.objects.count(), 2)

    @patch("public_api.views.httpx.post")
    def test_rejects_unapproved_origin_or_invalid_challenge(self, verify):
        self.assertEqual(self.post(origin="https://preview.example").status_code, 403)
        verify.return_value.json.return_value = {"success": True, "hostname": "other.example", "action": "lead"}
        self.assertEqual(self.post().status_code, 400)
        self.assertFalse(Lead.objects.exists())

    def test_preflight_and_closed_without_secret(self):
        response = self.client.options("/api/public/v1/leads/", HTTP_ORIGIN="https://landing.example")
        self.assertEqual(response["Access-Control-Allow-Origin"], "https://landing.example")
        self.assertNotIn("Access-Control-Allow-Credentials", response)
        with override_settings(PUBLIC_LEAD_TURNSTILE_SECRET=""):
            self.assertEqual(self.post().status_code, 503)

    @override_settings(PUBLIC_LEAD_NOTIFICATION_EMAILS=["team@example.test"])
    @patch("public_api.views.httpx.post")
    @patch("work.tasks.notify_lead.defer", side_effect=RuntimeError)
    def test_queue_failure_does_not_lose_a_saved_lead(self, enqueue, verify):
        verify.return_value.json.return_value = {"success": True, "hostname": "landing.example", "action": "lead"}
        with self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(self.post().status_code, 201)
        self.assertEqual(Lead.objects.count(), 1)
        enqueue.assert_called_once()

    @override_settings(DEBUG=False, PUBLIC_LEAD_ORIGINS={"https://preview.vercel.app": {"product": "okroot", "form_type": "waitlist", "consent_version": "v1"}})
    def test_production_rejects_preview_even_if_configured(self):
        self.assertEqual(self.post(origin="https://preview.vercel.app").status_code, 403)

    @patch("public_api.views.httpx.post")
    def test_waitlist_accepts_optional_message_and_rejects_other_product_fields(self, verify):
        verify.return_value.json.return_value = {"success": True, "hostname": "landing.example", "action": "lead"}
        self.assertEqual(self.post({**self.payload, "message": "A question"}).status_code, 201)
        self.assertEqual(Lead.objects.get().message, "A question")
        self.assertEqual(self.post({**self.payload, "submission_id": str(uuid4()), "region": "Antioquia"}).status_code, 400)

    @override_settings(PUBLIC_LEAD_ORIGINS={"https://landing.example": {"product": "terracore", "form_type": "waitlist", "consent_version": "v1"}})
    @patch("public_api.views.httpx.post")
    def test_terracore_requires_operation_fields_and_preserves_optional_details(self, verify):
        Product.objects.create(name="TerraCore", slug="terracore", description="Example")
        verify.return_value.json.return_value = {"success": True, "hostname": "landing.example", "action": "lead"}
        self.assertEqual(self.post().status_code, 400)
        data = {**self.payload, "company": "Farm", "phone": "12345678", "region": "Antioquia", "operation_type": "mixed", "site_count": 2, "person_count": 4, "records_system": "Paper", "plan_interest": "Tools"}
        self.assertEqual(self.post(data).status_code, 201)
        lead = Lead.objects.get()
        self.assertEqual((lead.operation_type, lead.site_count, lead.person_count, lead.plan_interest), ("mixed", 2, 4, "Tools"))

    @override_settings(PUBLIC_LEAD_ORIGINS={"https://landing.example": {"product": "lumina-w", "form_type": "contact", "consent_version": "v1"}})
    @patch("public_api.views.httpx.post")
    def test_contact_message_is_optional(self, verify):
        Product.objects.create(name="Lúmina W", slug="lumina-w", description="Example")
        verify.return_value.json.return_value = {"success": True, "hostname": "landing.example", "action": "lead"}
        self.assertEqual(self.post({**self.payload, "company": "Company", "phone": "12345678", "interest": "needs_guidance", "declared_stage": "exploring"}).status_code, 201)


class PublicCatalogApiTests(TestCase):
    def setUp(self):
        self.live_product = Product.objects.create(
            name="TerraCore",
            product_type=Product.ProductType.WEB_APPLICATION,
            description="Internal description",
            state=PublishState.ACTIVE,
            commercial_status=Product.CommercialStatus.PRESALE,
            is_public=True,
            display_order=10,
            public_tagline_es="Controla tu finca.",
            public_tagline_en="Manage your farm.",
            public_description_es="Plataforma agroindustrial.",
            public_description_en="Agro-industrial platform.",
            public_status_label_es="Preventa activa",
            public_status_label_en="Presale open",
            public_features_es="Animales\nProduccion",
            public_features_en="Animals\nProduction",
            public_cta_label_es="Conocer TerraCore",
            public_cta_label_en="Explore TerraCore",
            public_url="https://terracoreapp.co",
            docs_url="https://docs.terracoreapp.co",
        )
        self.private_product = Product.objects.create(
            name="Internal Tool",
            description="Private product",
            state=PublishState.ACTIVE,
            is_public=False,
        )
        self.paused_product = Product.objects.create(
            name="Paused Product",
            description="Paused public product",
            state=PublishState.PAUSED,
            is_public=True,
        )
        self.public_service = Service.objects.create(
            name="Custom Development",
            description="Internal service description",
            scope="Full-stack delivery",
            state=PublishState.ACTIVE,
            is_public=True,
            display_order=5,
            public_tag_es="Desarrollo a medida",
            public_tag_en="Custom software",
            public_title_es="Software para tu operacion",
            public_title_en="Software for your operation",
            public_description_es="Construimos sistemas a medida.",
            public_description_en="We build tailored systems.",
            public_features_es="Arquitectura escalable\nSeguridad integrada",
            public_features_en="Scalable architecture\nBuilt-in security",
            public_cta_label_es="Hablar con el equipo",
            public_cta_label_en="Talk to the team",
            public_cta_href="/contacto",
        )
        self.private_service = Service.objects.create(
            name="Internal Consulting",
            description="Private service",
            scope="Internal",
            state=PublishState.ACTIVE,
            is_public=False,
        )
        client = Client.objects.create(name="Secret Farm", contact_name="Ana", email="ana@secret.example.test")
        CommercialRelationship.objects.create(client=client, product=self.live_product)

    def test_landing_endpoint_returns_only_active_public_records_and_no_client_data(self):
        response = self.client.get(reverse("public-api-landing"))
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["version"], "1")
        self.assertEqual(payload["lang"], "es")
        self.assertEqual([item["slug"] for item in payload["products"]], ["terracore"])
        self.assertEqual([item["slug"] for item in payload["services"]], ["custom-development"])
        self.assertEqual(payload["products"][0]["tagline"], "Controla tu finca.")
        self.assertEqual(payload["products"][0]["features"], ["Animales", "Produccion"])
        self.assertNotIn("Secret Farm", response.content.decode())
        self.assertNotIn("clients", payload["products"][0])

    def test_english_and_all_language_modes(self):
        en_resp = self.client.get(f"{reverse('public-api-product-detail', args=['terracore'])}?lang=en")
        self.assertEqual(en_resp.status_code, 200)
        self.assertEqual(en_resp.json()["product"]["tagline"], "Manage your farm.")
        self.assertEqual(en_resp.json()["product"]["features"], ["Animals", "Production"])

        all_resp = self.client.get(f"{reverse('public-api-service-list')}?lang=all")
        self.assertEqual(all_resp.status_code, 200)
        service = all_resp.json()["services"][0]
        self.assertEqual(service["copy"]["es"]["title"], "Software para tu operacion")
        self.assertEqual(service["copy"]["en"]["title"], "Software for your operation")

    def test_private_or_paused_product_detail_returns_404(self):
        self.assertEqual(self.client.get(reverse("public-api-product-detail", args=[self.private_product.slug])).status_code, 404)
        self.assertEqual(self.client.get(reverse("public-api-product-detail", args=[self.paused_product.slug])).status_code, 404)

    def test_write_methods_are_rejected(self):
        self.assertEqual(self.client.post(reverse("public-api-landing"), {}).status_code, 405)
        self.assertEqual(self.client.post(reverse("public-api-product-list"), {}).status_code, 405)

    def test_bearer_token_is_enforced_when_configured(self):
        token = f"catalog-read-{self.live_product.pk}"
        with override_settings(PUBLIC_CATALOG_TOKEN=token):
            url = reverse("public-api-landing")
            self.assertEqual(self.client.get(url).status_code, 401)
            self.assertEqual(self.client.get(url, HTTP_AUTHORIZATION="Bearer wrong").status_code, 401)
            ok = self.client.get(url, HTTP_AUTHORIZATION=f"Bearer {token}")
            self.assertEqual(ok.status_code, 200)
            self.assertEqual(ok["Cache-Control"], "private, no-store")
