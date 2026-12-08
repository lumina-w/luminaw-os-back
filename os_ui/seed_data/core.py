"""People, company, clients, contacts, leads, opportunities, tools and process guides."""
import uuid
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group

from governance.models import CompanySettings, Membership, PersonProfile
from os_ui.models import (
    Client,
    CommercialRelationship,
    Contact,
    Lead,
    Opportunity,
    ProcessGuide,
    ProcessStep,
    Product,
    Service,
    ToolLink,
)

# Seed collaborators: invented names, "Demo" surnames, so nobody mistakes them for real people.
PEOPLE = [
    ("dev", "Camila", "Demo Rojas", "os-development", "Backend developer", ["engineering", "product"], ["catalog", "technical"]),
    ("design", "Mateo", "Demo Lopez", "os-development", "Product designer", ["design", "product"], ["catalog", "technical"]),
    ("sales", "Valeria", "Demo Gomez", "os-commercial", "Account executive", ["commercial", "marketing"], ["catalog", "commercial"]),
    ("success", "Santiago", "Demo Diaz", "os-commercial", "Customer success lead", ["customer_success"], ["catalog", "commercial"]),
    ("finance", "Laura", "Demo Perez", "os-read-only", "Finance analyst", ["finance", "operations"], ["catalog", "commercial", "technical"]),
]

CLIENTS = [
    ("Hacienda El Roble (demo)", "Andres Demo", "Operations manager", "Finca cafetera en Huila, 3 sedes."),
    ("Agro Sabana SAS (demo)", "Paula Demo", "General manager", "Ganaderia y cultivos en Cundinamarca."),
    ("Clinica Andina (demo)", "Diego Demo", "IT director", "Clinica privada, interesada en software a la medida."),
    ("Ferreteria Central (demo)", "Natalia Demo", "Owner", "Comercio con 2 puntos de venta en Bogota."),
    ("Colegio Los Pinos (demo)", "Julian Demo", "Rector", "Colegio privado, 600 estudiantes."),
    ("Transportes Rapidos (demo)", "Sofia Demo", "COO", "Flota de 40 vehiculos de carga."),
    ("Cafe Origen (demo)", "Tomas Demo", "Founder", "Tostadora de cafe especial con tienda en linea."),
    ("Inmobiliaria Norte (demo)", "Isabela Demo", "Commercial director", "Arriendos y ventas en Medellin."),
]


def _slug(text):
    return "".join(ch for ch in text.lower() if ch.isalnum())[:20]


def _people(ctx):
    users = get_user_model()
    for key, first, last, group, title, departments, sections in PEOPLE:
        username = f"{first[0]}{last.split()[0]}{key}".lower()
        user, _ = users.objects.get_or_create(
            username=username,
            defaults={"first_name": first, "last_name": last, "email": f"{username}@example.com"},
        )
        user.set_unusable_password()
        user.save()
        user.groups.add(Group.objects.get_or_create(name=group)[0])
        membership, _ = Membership.objects.get_or_create(
            user=user,
            defaults={"sections": sections, "departments": departments, "status": "active", "can_request_changes": True},
        )
        membership.products.set(ctx.products)
        PersonProfile.objects.get_or_create(
            user=user,
            defaults={"job_title": title, "language": "es", "timezone": "America/Bogota", "phone": "+57 601 555 0100"},
        )
        ctx.people[key] = user
    PersonProfile.objects.get_or_create(
        user=ctx.owner, defaults={"job_title": "CEO", "language": "es", "timezone": "America/Bogota"}
    )


def seed(ctx):
    ctx.products = list(Product.objects.order_by("id"))
    ctx.services = list(Service.objects.order_by("id"))
    _people(ctx)
    if not CompanySettings.objects.exists():
        CompanySettings.objects.create(
            name="Lumina W", legal_name="Lumina W SAS (demo)", tax_id="900000000-0", country="CO",
            default_currency="COP", website="https://example.com", ai_budget_per_month_usd=Decimal("300"),
        )
    if Client.objects.exists():
        ctx.clients = list(Client.objects.order_by("id"))
        return
    for index, (name, contact, role, notes) in enumerate(CLIENTS):
        slug = _slug(name)
        client = Client.objects.create(
            name=name, contact_name=contact, email=f"contacto@{slug}.example.com",
            phone=f"+57 601 555 01{index:02d}", notes=notes,
        )
        Contact.objects.create(client=client, name=contact, role=role, email=f"{_slug(contact)}@{slug}.example.com")
        Contact.objects.create(client=client, name=f"Asistente {index + 1} Demo", role="Assistant", email=f"asistente@{slug}.example.com")
        ctx.clients.append(client)

    today = ctx.now.date()
    stages = ["new", "conversation", "proposal", "won", "lost", "conversation", "proposal", "won"]
    for index, client in enumerate(ctx.clients):
        product = ctx.products[index % len(ctx.products)] if index % 2 == 0 else None
        service = None if product else ctx.services[index % len(ctx.services)]
        Opportunity.objects.create(
            party_name=client.name, client=client, product=product, service=service, stage=stages[index],
            amount=Decimal(4_500_000 + index * 1_250_000), currency="COP", owner=ctx.people["sales"],
            expected_close_date=today + timedelta(days=10 + index * 7), kind=["new", "renewal", "upsell"][index % 3],
            next_action="Enviar propuesta revisada" if stages[index] == "proposal" else "Llamada de seguimiento",
            follow_up_date=today + timedelta(days=index + 1),
        )
        if stages[index] == "won":
            CommercialRelationship.objects.create(client=client, product=product, service=service, source="opportunity_won")

    for index in range(10):
        stage = ["new", "new", "qualified", "disqualified", "converted"][index % 5]
        Lead.objects.create(
            submission_id=uuid.uuid4(), name=f"Prospecto {index + 1} Demo", email=f"prospecto{index + 1}@example.com",
            company=f"Empresa Demo {index + 1}", phone=f"+57 300 555 01{index:02d}", region="Huila" if index % 2 else "Antioquia",
            operation_type="coffee" if index % 2 else "livestock", site_count=1 + index % 4, person_count=5 + index * 3,
            product=ctx.products[index % len(ctx.products)], form_type="demo_request", source="landing",
            locale="es", message="Quiero conocer el producto (dato ficticio).", consent_at=ctx.now - timedelta(days=index),
            consent_version="2026-01", stage=stage,
        )

    for name, url, purpose in [
        ("GitHub (demo)", "https://github.com/example", "Repositorios y pull requests."),
        ("Figma (demo)", "https://figma.com/example", "Diseno de producto."),
        ("Cloudflare (demo)", "https://dash.cloudflare.com/example", "DNS y tuneles."),
        ("Mailpit local", "http://mail.os.localhost:55412", "Correos enviados en local y dev."),
    ]:
        ToolLink.objects.create(name=name, url=url, purpose=purpose)
    for title, when, steps in [
        ("Alta de un cliente nuevo", "Cuando se gana una oportunidad.", ["Crear el cliente", "Enviar contrato", "Agendar kickoff"]),
        ("Publicar una version", "Antes de promover dev a main.", ["Revisar CI", "Revisar dev en local", "Mergear stg a main"]),
        ("Atender un incidente", "Cuando cae un servicio.", ["Abrir incidente", "Avisar a clientes", "Escribir postmortem"]),
    ]:
        guide = ProcessGuide.objects.create(title=title, when_to_use=when)
        for position, content in enumerate(steps, start=1):
            ProcessStep.objects.create(guide=guide, position=position, content=content, requires_confirmation=position == len(steps))
