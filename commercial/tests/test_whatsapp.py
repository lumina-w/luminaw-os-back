import hashlib
import hmac
import json
from datetime import timedelta
from types import SimpleNamespace
from unittest import mock

from django.test import override_settings
from django.utils import timezone

from api.tests import APITestCaseBase
from commercial import sales_chat, whatsapp
from commercial.models import WhatsAppContact, WhatsAppMessage
from integrations.models import ProductCatalog, ProductSource
from knowledgebase.models import Entry
from knowledgebase.services import index_entry
from orchestration import claude
from orchestration.tests.test_orchestration import worker
from os_ui.models import Product, PublishState
from work.models import AgentMessage, Run, Task

SECRET = "app-" + "secret"
SETTINGS = {
    "ANTHROPIC_API_KEY": "test-key",
    "WHATSAPP_ACCESS_TOKEN": "wa-" + "token",
    "WHATSAPP_PHONE_NUMBER_ID": "1234",
    "WHATSAPP_APP_SECRET": SECRET,
    "WHATSAPP_VERIFY_TOKEN": "verify-me",
}


def text_block(text):
    return SimpleNamespace(type="text", text=text)


def tool_block(name, params, block_id="toolu_1"):
    return SimpleNamespace(type="tool_use", id=block_id, name=name, input=params)


class FakeToolClaude:
    """Stands in for anthropic.Anthropic in a tool loop: returns the queued turns and records each request."""

    def __init__(self, *turns):
        self.turns, self.calls = list(turns), []
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self.create))

    def create(self, **kwargs):
        self.calls.append({**kwargs, "messages": list(kwargs["messages"])})
        content = self.turns.pop(0)
        stop = "tool_use" if any(block.type == "tool_use" for block in content) else "end_turn"
        return SimpleNamespace(model=kwargs["model"], stop_reason=stop, content=content, usage=SimpleNamespace(input_tokens=1000, output_tokens=200))


class FakeGraph:
    """Stands in for the httpx client that calls the WhatsApp Cloud API."""

    def __init__(self, status=200):
        self.status, self.sent = status, []

    def close(self):
        pass

    def post(self, url, json=None, headers=None):
        self.sent.append({"url": url, "json": json, "headers": headers})
        number = len(self.sent)
        status = self.status

        def raise_for_status():
            if status >= 400:
                import httpx

                raise httpx.HTTPStatusError("error", request=None, response=SimpleNamespace(status_code=status))

        return SimpleNamespace(status_code=status, raise_for_status=raise_for_status, json=lambda: {"messages": [{"id": f"wamid.out{number}"}]})


def inbound(text, message_id="wamid.in1", wa_id="573001112233", name="Ana"):
    return {
        "object": "whatsapp_business_account",
        "entry": [{"changes": [{"field": "messages", "value": {
            "metadata": {"phone_number_id": "1234"},
            "contacts": [{"wa_id": wa_id, "profile": {"name": name}}],
            "messages": [{"from": wa_id, "id": message_id, "type": "text", "text": {"body": text}}],
        }}]}],
    }


@override_settings(**SETTINGS)
class WhatsAppSalesTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.owner = self._make_user("owner", "os-owner")
        self.sales = worker(self.owner, "Sales", "commercial", autonomy_level=2, budget_per_run_usd=None)
        source = ProductSource.objects.create(slug="terracore", name="TerraCore", product=self.product, base_url="https://terracore.example.test/internal/commercial/v1")
        ProductCatalog.objects.create(source=source, plans=[{"code": "pro", "name": "Pro", "price": "COP 390.000"}], faqs=[{"q": "¿Funciona sin internet?", "a": "Sí"}])
        public = Entry.objects.create(ref="github:lumina-w/terracore-docs/partos.md", source=Entry.Source.GITHUB, kind=Entry.Kind.DOCUMENTATION, title="Registro de partos", content="TerraCore registra partos y crías por finca.", product=self.product)
        internal = Entry.objects.create(ref="github:lumina-w/terracore-back/CLAUDE.md", source=Entry.Source.GITHUB, kind=Entry.Kind.GUIDE, title="Internal", content="partos secreto interno clave", product=self.product)
        index_entry(public)
        index_entry(internal)

    def post_hook(self, payload, secret=SECRET):
        body = json.dumps(payload).encode()
        signature = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
        with mock.patch("commercial.tasks.queue_whatsapp_reply") as queue, self.captureOnCommitCallbacks(execute=True):
            response = self.client.post("/api/public/v1/whatsapp/webhook/", body, content_type="application/json", HTTP_X_HUB_SIGNATURE_256=signature)
        return response, queue

    def test_webhook_verifies_meta_and_rejects_unsigned_calls(self):
        ok = self.client.get("/api/public/v1/whatsapp/webhook/", {"hub.mode": "subscribe", "hub.verify_token": "verify-me", "hub.challenge": "42"})
        self.assertEqual((ok.status_code, ok.content), (200, b"42"))
        self.assertEqual(self.client.get("/api/public/v1/whatsapp/webhook/", {"hub.mode": "subscribe", "hub.verify_token": "wrong", "hub.challenge": "42"}).status_code, 403)
        response, queue = self.post_hook(inbound("Hola"), secret="forged")
        self.assertEqual(response.status_code, 403)
        self.assertFalse(WhatsAppMessage.objects.exists())
        queue.assert_not_called()

    def test_webhook_stores_once_and_queues_a_reply(self):
        response, queue = self.post_hook(inbound("Hola, ¿TerraCore sirve para ganado?"))
        self.assertEqual(response.status_code, 200)
        contact = WhatsAppContact.objects.get()
        queue.assert_called_once_with(contact.pk)
        self.assertEqual((contact.wa_id, contact.profile_name), ("573001112233", "Ana"))
        _, queue = self.post_hook(inbound("Hola, ¿TerraCore sirve para ganado?"))
        queue.assert_not_called()
        self.assertEqual(WhatsAppMessage.objects.count(), 1)

    def test_agent_looks_up_public_docs_and_answers(self):
        self.post_hook(inbound("¿TerraCore registra partos?"))
        contact = WhatsAppContact.objects.get()
        fake = FakeToolClaude(
            [tool_block("search_product_docs", {"query": "partos", "product": "TerraCore"})],
            [tool_block("save_contact_details", {"name": "Ana", "product": "terracore", "notes": "Ganadería"}, "toolu_2")],
            [text_block("Sí, Ana. TerraCore registra partos y crías por finca. ¿Cuántas fincas manejas?")],
        )
        graph = FakeGraph()
        sent = sales_chat.reply(contact.pk, client=fake, http=graph)
        self.assertEqual(sent.status, WhatsAppMessage.Status.SENT)
        self.assertEqual(graph.sent[0]["json"]["to"], "573001112233")
        self.assertIn("partos", graph.sent[0]["json"]["text"]["body"])
        tool_result = fake.calls[1]["messages"][-1]["content"][0]["content"]
        self.assertIn("registra partos", tool_result)
        self.assertNotIn("secreto", tool_result)
        contact.refresh_from_db()
        self.assertEqual((contact.name, contact.product, contact.notes), ("Ana", self.product, "Ganadería"))
        run = Run.objects.get(action=sales_chat.ACTION)
        self.assertEqual((run.input_tokens, run.output_tokens, run.status), (3000, 600, Run.Status.SUCCEEDED))
        self.assertFalse(contact.messages.filter(direction="inbound", answered=False).exists())
        self.assertIsNone(sales_chat.reply(contact.pk, client=FakeToolClaude(), http=graph))

    def test_offer_comes_from_the_published_catalog(self):
        offer = sales_chat.get_product_offer("terracore")
        self.assertIn("COP 390.000", offer)
        self.assertIn("No public product", sales_chat.get_product_offer("Private"))
        Product.objects.create(name="Hidden", description="x", state=PublishState.ACTIVE, is_public=False)
        self.assertIn("No public product", sales_chat.get_product_offer("Hidden"))

    def test_hand_off_silences_the_agent_and_gives_the_owner_a_task(self):
        self.post_hook(inbound("Quiero un descuento"))
        contact = WhatsAppContact.objects.get()
        fake = FakeToolClaude(
            [tool_block("hand_off_to_person", {"reason": "Pide descuento", "summary": "Ana, ganadería, quiere descuento."})],
            [text_block("Te va a escribir una persona del equipo por aquí.")],
        )
        sales_chat.reply(contact.pk, client=fake, http=FakeGraph())
        contact.refresh_from_db()
        self.assertTrue(contact.human_takeover)
        task = Task.objects.get(title__startswith="WhatsApp:")
        self.assertEqual((task.assignee, task.priority), (self.owner, "high"))
        self.assertTrue(AgentMessage.objects.filter(agent=self.sales, text__contains="Pide descuento").exists())
        self.post_hook(inbound("¿Hola?", message_id="wamid.in2"))
        self.assertIsNone(sales_chat.reply(contact.pk, client=FakeToolClaude(), http=FakeGraph()))

    def test_agent_failure_hands_off_and_sends_a_holding_reply(self):
        self.post_hook(inbound("Hola"))
        contact = WhatsAppContact.objects.get()
        self.sales.paused = True
        self.sales.save()
        graph = FakeGraph()
        sales_chat.reply(contact.pk, client=FakeToolClaude(), http=graph)
        self.assertEqual(graph.sent[0]["json"]["text"]["body"], sales_chat.FALLBACK_REPLY)
        contact.refresh_from_db()
        self.assertTrue(contact.human_takeover)

    def test_opt_out_is_confirmed_once_and_blocks_later_messages(self):
        self.post_hook(inbound("BAJA"))
        contact = WhatsAppContact.objects.get()
        graph = FakeGraph()
        sales_chat.reply(contact.pk, client=FakeToolClaude(), http=graph)
        self.assertEqual(graph.sent[0]["json"]["text"]["body"], sales_chat.OPT_OUT_REPLY)
        contact.refresh_from_db()
        with self.assertRaises(whatsapp.WhatsAppError):
            whatsapp.send_text(contact, "Hola de nuevo", client=graph)

    def test_free_text_only_inside_the_24_hour_window(self):
        self.post_hook(inbound("Hola"))
        contact = WhatsAppContact.objects.get()
        WhatsAppContact.objects.filter(pk=contact.pk).update(last_inbound_at=timezone.now() - timedelta(hours=25))
        contact.refresh_from_db()
        with self.assertRaises(whatsapp.WhatsAppError):
            whatsapp.send_text(contact, "Hola", client=FakeGraph())
        self.assertIsNone(sales_chat.reply(contact.pk, client=FakeToolClaude(), http=FakeGraph()))

    def test_delivery_statuses_only_move_forward(self):
        self.post_hook(inbound("Hola"))
        contact = WhatsAppContact.objects.get()
        sent = whatsapp.send_text(contact, "Hola Ana", client=FakeGraph())

        def status(value):
            return {"entry": [{"changes": [{"field": "messages", "value": {"metadata": {"phone_number_id": "1234"}, "statuses": [{"id": sent.wa_message_id, "status": value}]}}]}]}

        self.post_hook(status("read"))
        self.post_hook(status("delivered"))
        sent.refresh_from_db()
        self.assertEqual(sent.status, WhatsAppMessage.Status.READ)

    def test_owner_reads_replies_and_hands_back(self):
        self.post_hook(inbound("Hola"))
        contact = WhatsAppContact.objects.get()
        self.assertEqual(self.client.get("/api/v1/whatsapp/conversations/").json()[0]["wa_id"], "573001112233")
        with mock.patch("commercial.whatsapp.httpx.Client", return_value=FakeGraph()):
            response = self.client.post(f"/api/v1/whatsapp/conversations/{contact.pk}/messages/", {"text": "Hola Ana, soy Laura."}, content_type="application/json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["by"], "person")
        contact.refresh_from_db()
        self.assertTrue(contact.human_takeover)
        messages = self.client.get(f"/api/v1/whatsapp/conversations/{contact.pk}/messages/").json()["messages"]
        self.assertEqual([m["by"] for m in messages], ["contact", "person"])
        with mock.patch("commercial.tasks.queue_whatsapp_reply") as queue:
            self.client.post(f"/api/v1/whatsapp/conversations/{contact.pk}/takeover/", {"human_takeover": False}, content_type="application/json")
        queue.assert_not_called()
        self.assertFalse(WhatsAppContact.objects.get().human_takeover)

    def test_only_the_owner_reads_conversations(self):
        self._make_user("seller", "os-commercial")
        self.assertEqual(self.client.get("/api/v1/whatsapp/conversations/").status_code, 403)


@override_settings(ANTHROPIC_API_KEY="test-key")
class ConverseTests(APITestCaseBase):
    def test_too_many_tool_rounds_fail_the_run(self):
        owner = self._make_user("owner", "os-owner")
        agent = worker(owner, "Sales", "commercial")
        turns = [[tool_block("noop", {}, f"toolu_{n}")] for n in range(claude.MAX_TOOL_ROUNDS)]
        with self.assertRaises(claude.AgentRunError):
            claude.converse(agent, [{"role": "user", "content": "hola"}], [], lambda name, params: "ok", title="t", client=FakeToolClaude(*turns))
        self.assertEqual(Run.objects.get().status, Run.Status.FAILED)

    def test_a_failing_tool_is_reported_to_the_model_not_raised(self):
        owner = self._make_user("owner", "os-owner")
        agent = worker(owner, "Sales", "commercial")
        fake = FakeToolClaude([tool_block("broken", {})], [text_block("Lo confirmo con el equipo.")])

        def run_tool(name, params):
            raise RuntimeError("boom")

        text, run = claude.converse(agent, [{"role": "user", "content": "hola"}], [], run_tool, title="t", client=fake)
        self.assertEqual(text, "Lo confirmo con el equipo.")
        self.assertTrue(fake.calls[1]["messages"][-1]["content"][0]["is_error"])
