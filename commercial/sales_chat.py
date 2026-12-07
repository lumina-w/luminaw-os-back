"""The sales agent on WhatsApp: it answers people who write to the sales number, looking up what it needs.

The agent only sees public knowledge: the products' public copy, the catalog each product publishes (plans,
features and FAQs), published help articles and the public `*-docs` repositories. Internal documents, clients,
other conversations and anything private stay out of its tools, because whatever it reads can end up in a message
to a stranger. When it cannot answer, the person wants a discount, a contract or a human, or something goes wrong,
it hands the conversation to the owner and stays silent until the owner gives it back.
"""

import logging

from django.db import transaction
from django.db.models import Q

from governance.models import Agent
from infra.alerts import owner_user
from orchestration import claude
from os_ui.models import Product, PublishState
from work import engine
from work.models import AgentMessage, Department, Priority

from commercial import whatsapp
from commercial.models import WhatsAppContact, WhatsAppMessage

logger = logging.getLogger(__name__)

ACTION = "commercial.whatsapp_reply"
HISTORY = 30
MAX_PASSAGES = 6
OPT_OUT_REPLY = "Listo, no te escribiremos más por aquí. Si en algún momento necesitas algo, escríbenos de nuevo."
FALLBACK_REPLY = "Gracias por escribir. En un momento te responde una persona del equipo."

GUIDE = """You are talking on WhatsApp with someone interested in Lúmina W's products. You are part of the sales
team. Your goal is to understand what they need, explain how the right product helps, and move to a concrete next
step: a demo, a trial or a call with the team.

How you write:
- Like a person on the sales team writes on WhatsApp: short messages (one to four sentences), warm and direct,
  in the person's language (Spanish as written in Colombia unless they write in English). No headings, no bullet
  lists unless they ask for a comparison, no emojis unless they use them first, no exclamation marks in a row.
- One question at a time. Learn about their operation (what they do, size, sites, people, how they keep records
  today) before recommending a plan.
- Never invent facts. Every feature, plan, price, integration or limit you mention must come from your tools. If
  the tools do not have it, say you will confirm it with the team and hand the conversation off.
- Never promise discounts, custom prices, delivery dates, contracts or legal terms: hand those to a person.
- If they ask whether you are a person or an AI, say honestly that you are Lúmina W's virtual sales assistant
  and that a person from the team can take over whenever they want.
- Do not ask for passwords, card numbers, ID numbers or any sensitive data.
- Save what you learn about them with save_contact_details as soon as you learn it.

Your tools look up public product information. Use them whenever the answer depends on product facts."""

TOOLS = [
    {
        "name": "search_product_docs",
        "description": "Search the public documentation and help articles of Lúmina W's products. Returns the most relevant passages with their titles. Use it for questions about features, how something works, requirements or setup.",
        "input_schema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "What to look for, in Spanish or English."},
                "product": {"type": "string", "description": "Product name or slug to search in; leave out to search all products."},
            },
            "required": ["query"],
            "additionalProperties": False,
        },
    },
    {
        "name": "get_product_offer",
        "description": "Get a product's public offer: description, plans with their prices and limits, features and frequently asked questions. Use it before recommending a plan or quoting a price.",
        "input_schema": {
            "type": "object",
            "properties": {"product": {"type": "string", "description": "Product name or slug."}},
            "required": ["product"],
            "additionalProperties": False,
        },
    },
    {
        "name": "save_contact_details",
        "description": "Save what you learned about the person: their name, company, the product they are interested in and short notes on their needs and the agreed next step. Send only the fields you learned; notes replace the previous notes, so include what still matters.",
        "input_schema": {
            "type": "object",
            "properties": {
                "name": {"type": "string"},
                "company": {"type": "string"},
                "product": {"type": "string", "description": "Product name or slug."},
                "notes": {"type": "string"},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "hand_off_to_person",
        "description": "Pass the conversation to a person on the team, who is notified with your summary. Use it when the person asks for a human, wants a demo scheduled, asks for a discount, a custom quote, a contract or something the tools do not answer, or is upset. After calling it, tell them briefly that someone from the team will continue the conversation here.",
        "input_schema": {
            "type": "object",
            "properties": {
                "reason": {"type": "string", "description": "Why a person is needed, in one sentence."},
                "summary": {"type": "string", "description": "Who they are, what they need and what was said, in Spanish, for the team."},
            },
            "required": ["reason", "summary"],
            "additionalProperties": False,
        },
    },
]


def agent():
    return claude.worker_agent(Agent.Capability.COMMERCIAL)


def public_products():
    return Product.objects.filter(state=PublishState.ACTIVE, is_public=True)


def find_product(name):
    name = (name or "").strip()
    if not name:
        return None
    return public_products().filter(Q(slug__iexact=name) | Q(name__iexact=name)).first() or public_products().filter(name__icontains=name).first()


def _public_entries(product=None):
    from knowledgebase.models import Entry

    entries = Entry.objects.filter(source=Entry.Source.GITHUB, ref__regex=r"^github:[^/]+/[^/]+-docs/")
    entries = entries.filter(product__in=public_products())
    return entries.filter(product=product) if product else entries


def search_product_docs(query, product=None):
    from knowledgebase import services
    from support.models import HelpArticle

    target = find_product(product) if product else None
    if product and target is None:
        return f"No public product is called {product!r}. Products: {product_names()}."
    parts = []
    for chunk, _ in services.search(query, entries=_public_entries(target), limit=MAX_PASSAGES):
        parts.append(f"[{chunk.entry.product.name if chunk.entry.product else ''}: {chunk.entry.title}]\n{chunk.text}")
    articles = HelpArticle.objects.filter(published=True, product__in=public_products())
    if target:
        articles = articles.filter(product=target)
    terms = [term for term in query.split() if len(term) > 3][:6]
    if terms:
        condition = Q()
        for term in terms:
            condition |= Q(title__icontains=term) | Q(body__icontains=term)
        for article in articles.filter(condition).select_related("product")[:3]:
            parts.append(f"[{article.product.name if article.product else ''} help: {article.title}]\n{article.body[:3000]}")
    return "\n\n".join(parts) or "Nothing in the public documentation matches. Do not guess: offer to confirm it with the team."


def get_product_offer(product):
    target = find_product(product)
    if target is None:
        return f"No public product is called {product!r}. Products: {product_names()}."
    lines = [f"Product: {target.name}", target.public_tagline_es or target.public_tagline_en, target.public_description_es or target.public_description_en]
    catalog = _catalog(target)
    if catalog is not None:
        if catalog.plans:
            lines.append(f"Plans: {catalog.plans}")
        if catalog.features:
            lines.append(f"Features: {catalog.features}")
        if catalog.faqs:
            lines.append(f"FAQs: {catalog.faqs}")
    else:
        lines.append("No published plans or prices yet: do not quote any price; offer to confirm with the team.")
    return "\n".join(line for line in lines if line)[:20000]


def _catalog(product):
    from integrations.models import ProductCatalog

    return ProductCatalog.objects.filter(source__product=product).first()


def product_names():
    return ", ".join(public_products().values_list("name", flat=True)) or "none yet"


def _save_details(contact, details):
    fields = []
    for key in ("name", "company"):
        value = (details.get(key) or "").strip()[:200]
        if value:
            setattr(contact, key, value)
            fields.append(key)
    if details.get("product"):
        target = find_product(details["product"])
        if target:
            contact.product = target
            fields.append("product")
    if (details.get("notes") or "").strip():
        contact.notes = details["notes"].strip()[:4000]
        fields.append("notes")
    if fields:
        contact.save(update_fields=[*fields, "updated_at"])
    return "Saved." if fields else "Nothing to save."


def hand_off(contact, reason, summary, sales=None):
    """Silence the agent for this contact and give the owner a task with the summary."""
    with transaction.atomic():
        contact.human_takeover = True
        contact.save(update_fields=["human_takeover", "updated_at"])
        owner = owner_user()
        who = contact.name or contact.profile_name or contact.wa_id
        engine.spawn(
            title=f"WhatsApp: {who} needs a person"[:200],
            description=f"{reason}\n\n{summary}\n\nContact: {contact.wa_id}. Reply from the WhatsApp conversations in the OS, then hand it back to the agent.",
            department=Department.COMMERCIAL,
            product=contact.product,
            assignee=owner,
            created_by=sales.user if sales else None,
            priority=Priority.HIGH,
        )
        if sales is not None:
            AgentMessage.objects.create(agent=sales, direction=AgentMessage.Direction.FROM_AGENT, text=f"Pasé a una persona la conversación de WhatsApp con {who}: {reason}")
    return "Handed off. A person will continue; tell them briefly."


def _context(contact):
    known = [
        f"WhatsApp profile name: {contact.profile_name}" if contact.profile_name else "",
        f"Name: {contact.name}" if contact.name else "",
        f"Company: {contact.company}" if contact.company else "",
        f"Interested in: {contact.product.name}" if contact.product else "",
        f"Your notes: {contact.notes}" if contact.notes else "",
    ]
    if contact.lead_id:
        lead = contact.lead
        known.append(f"They also filled the web form: company {lead.company}, sites {lead.site_count}, people {lead.person_count}, records in {lead.records_system}, message: {lead.message}")
    facts = "\n".join(line for line in known if line) or "Nothing yet."
    return f"{GUIDE}\n\nPublic products: {product_names()}.\n\nWhat you know about this person:\n{facts}"


def _transcript(contact):
    """The recent conversation as Messages API turns, consecutive messages of one side joined."""
    recent = list(contact.messages.exclude(status=WhatsAppMessage.Status.FAILED).order_by("-created_at", "-pk")[:HISTORY])[::-1]
    turns = []
    for message in recent:
        role = "user" if message.direction == WhatsAppMessage.Direction.INBOUND else "assistant"
        text = message.text if role == "user" or message.run_id else f"(a person from the team wrote) {message.text}"
        if turns and turns[-1]["role"] == role:
            turns[-1]["content"] += f"\n{text}"
        else:
            turns.append({"role": role, "content": text})
    while turns and turns[0]["role"] != "user":
        turns.pop(0)
    return turns


def reply(contact_id, client=None, http=None):
    """Answer what a contact wrote since the last reply. Returns the message sent, or None."""
    contact = WhatsAppContact.objects.select_related("product", "lead").filter(pk=contact_id).first()
    if contact is None:
        return None
    pending = contact.messages.filter(direction=WhatsAppMessage.Direction.INBOUND, answered=False)
    if not pending.exists():
        return None
    if contact.opted_out_at is not None:
        pending.update(answered=True)
        try:
            return whatsapp.send_text(contact, OPT_OUT_REPLY, client=http, confirming_opt_out=True)
        except whatsapp.WhatsAppError:
            return None
    if contact.human_takeover or not whatsapp.in_service_window(contact):
        return None
    sales = agent()
    if sales is None:
        return None
    turns = _transcript(contact)
    if not turns or turns[-1]["role"] != "user":
        return None

    def run_tool(name, params):
        if name == "search_product_docs":
            return search_product_docs(params.get("query", ""), params.get("product"))
        if name == "get_product_offer":
            return get_product_offer(params.get("product", ""))
        if name == "save_contact_details":
            return _save_details(contact, params)
        if name == "hand_off_to_person":
            return hand_off(contact, params.get("reason", ""), params.get("summary", ""), sales)
        raise ValueError(f"Unknown tool {name}")

    who = contact.name or contact.profile_name or contact.wa_id
    try:
        text, run = claude.converse(sales, turns, TOOLS, run_tool, title=f"WhatsApp: {who}", context=_context(contact), action=ACTION, client=client)
    except claude.AgentRunError as exc:
        logger.warning("sales_chat.reply failed contact=%s error=%s", contact.pk, exc)
        contact.refresh_from_db()
        if not contact.human_takeover:
            hand_off(contact, f"The agent could not answer: {exc}", "Read the conversation in the OS and answer.", sales)
        try:
            return whatsapp.send_text(contact, FALLBACK_REPLY, client=http)
        except whatsapp.WhatsAppError:
            return None
    try:
        return whatsapp.send_text(contact, text, run=run, client=http)
    except whatsapp.WhatsAppError as exc:
        logger.warning("sales_chat.send failed contact=%s error=%s", contact.pk, exc)
        return None
