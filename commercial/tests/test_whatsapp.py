import base64
import hashlib
import hmac
import json
import time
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

KEY = b"signing-" + b"key-for-tests"
SECRET = "whsec_" + base64.b64encode(KEY).decode()
OUR_NUMBER = "+573000000000"
SETTINGS = {
    "ANTHROPIC_API_KEY": "test-key",
    "BIRD_API_KEY": "bird-" + "key",
    "BIRD_API_URL": "https://bird.example.test",
    "BIRD_WEBHOOK_SECRET": SECRET,
    "WHATSAPP_FROM_NUMBER": OUR_NUMBER,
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

        return SimpleNamespace(status_code=status, raise_for_status=raise_for_status, json=lambda: {"id": f"wam_out{number}", "status": "accepted"})


def inbound(text, message_id="wam_in1", phone="+573001112233", name="Ana"):
    return {
        "type": "whatsapp.received",
        "timestamp": "2026-12-06T23:50:00Z",
        "data": {"whatsapp_id": message_id, "workspace_id": "ws_1", "direction": "inbound", "from": {"phone_number": phone, "display_name": name}, "to": {"phone_number": OUR_NUMBER}, "text": {"body": text}},
    }


def status_event(kind, message_id, phone="+573001112233", **extra):
    return {"type": kind, "timestamp": "2026-12-06T23:51:00Z", "data": {"whatsapp_id": message_id, "direction": "outbound", "from": {"phone_number": OUR_NUMBER}, "to": {"phone_number": phone}, **extra}}


def signed_headers(body, key=KEY, delivery="msg_1", stamp=None):
    stamp = str(int(time.time()) if stamp is None else stamp)
    signature = base64.b64encode(hmac.new(key, f"{delivery}.{stamp}.".encode() + body, hashlib.sha256).digest()).decode()
    return {"HTTP_WEBHOOK_ID": delivery, "HTTP_WEBHOOK_TIMESTAMP": stamp, "HTTP_WEBHOOK_SIGNATURE": f"v1,old v1,{signature}"}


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

    def post_hook(self, payload, key=KEY, stamp=None):
        body = json.dumps(payload).encode()
        with mock.patch("commercial.tasks.queue_whatsapp_reply") as queue, self.captureOnCommitCallbacks(execute=True):
            response = self.client.post("/api/public/v1/whatsapp/webhook/", body, content_type="application/json", **signed_headers(body, key, stamp=stamp))
        return response, queue

    def test_webhook_rejects_unsigned_forged_and_stale_calls(self):
        response, queue = self.post_hook(inbound("Hola"), key=b"forged")
        self.assertEqual(response.status_code, 403)
        response, _ = self.post_hook(inbound("Hola"), stamp=int(time.time()) - 600)
        self.assertEqual(response.status_code, 403)
        self.assertEqual(self.client.post("/api/public/v1/whatsapp/webhook/", b"{}", content_type="application/json").status_code, 403)
        self.assertEqual(self.client.get("/api/public/v1/whatsapp/webhook/").status_code, 405)
        self.assertFalse(WhatsAppMessage.objects.exists())
        queue.assert_not_called()

    def test_webhook_stores_once_and_queues_a_reply(self):
        response, queue = self.post_hook(inbound("Hola, ¿TerraCore sirve para ganado?"))
        self.assertEqual(response.status_code, 200)
        contact = WhatsAppContact.objects.get()
        queue.assert_called_once_with(contact.pk)
        self.assertEqual((contact.wa_id, contact.profile_name), ("+573001112233", "Ana"))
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
        self.assertEqual(graph.sent[0]["url"], "https://bird.example.test/v1/whatsapp/messages")
        self.assertEqual((graph.sent[0]["json"]["to"], graph.sent[0]["json"]["from"]), ("+573001112233", OUR_NUMBER))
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
        self.assertIn("Contact: +573001112233.", task.description)
        self.assertTrue(AgentMessage.objects.filter(agent=self.sales, text__contains="Pide descuento").exists())
        self.post_hook(inbound("¿Hola?", message_id="wam_in2"))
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

        self.post_hook(status_event("whatsapp.read", sent.wa_message_id))
        self.post_hook(status_event("whatsapp.delivered", sent.wa_message_id))
        sent.refresh_from_db()
        self.assertEqual(sent.status, WhatsAppMessage.Status.READ)
        self.post_hook(status_event("whatsapp.failed", sent.wa_message_id, error="expired"))
        sent.refresh_from_db()
        self.assertEqual((sent.status, sent.error), (WhatsAppMessage.Status.FAILED, "expired"))

    def test_a_reply_from_the_business_app_takes_the_conversation(self):
        self.post_hook(inbound("Hola"))
        contact = WhatsAppContact.objects.get()
        self.post_hook(status_event("whatsapp.sent", "wam_app1", text={"body": "Hola Ana, soy Laura"}))
        contact.refresh_from_db()
        self.assertTrue(contact.human_takeover)
        echo = contact.messages.get(wa_message_id="wam_app1")
        self.assertEqual((echo.direction, echo.text, echo.run_id), ("outbound", "Hola Ana, soy Laura", None))
        self.assertFalse(contact.messages.filter(direction="inbound", answered=False).exists())
        self.post_hook(status_event("whatsapp.delivered", "wam_app1"))
        self.assertEqual(contact.messages.count(), 2)
        self.assertIsNone(sales_chat.reply(contact.pk, client=FakeToolClaude(), http=FakeGraph()))

    def test_messages_to_another_number_are_ignored(self):
        payload = inbound("Hola")
        payload["data"]["to"]["phone_number"] = "+19999999999"
        response, queue = self.post_hook(payload)
        self.assertEqual(response.status_code, 200)
        self.assertFalse(WhatsAppMessage.objects.exists())
        queue.assert_not_called()

    def test_owner_reads_replies_and_hands_back(self):
        self.post_hook(inbound("Hola"))
        contact = WhatsAppContact.objects.get()
        self.assertEqual(self.client.get("/api/v1/whatsapp/conversations/").json()[0]["wa_id"], "+573001112233")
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
