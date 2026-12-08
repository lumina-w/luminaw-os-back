"""Commercial, projects, finance and executive demo data: proposals, contracts, client projects, invoices and KPIs.

Rows are created with the ORM directly, never through services: nothing is sent, dispatched or queued.
"""
from datetime import date, timedelta
from decimal import Decimal

from django.db import transaction

from commercial.models import (
    Billing,
    Contract,
    Demo,
    LeadEmail,
    LeadOutreach,
    Proposal,
    ProposalTemplate,
    ProposalVersion,
    WhatsAppContact,
    WhatsAppMessage,
)
from executive.models import KPI, Decision, KPIValue
from finance.models import ExchangeRate, Expense, FinanceReport, Invoice
from governance.models import Agent
from os_ui.models import Lead, Opportunity
from projects.models import ClientProject, Deliverable, Member, Milestone, Sprint, SprintReport, Story
from work.models import Department, Priority, Task


def _month_start(day, offset=0):
    year, month = divmod(day.year * 12 + day.month - 1 + offset, 12)
    return date(year, month + 1, 1)


def _backdate(instance, when, field="created_at"):
    """auto_now_add ignores the value passed to create(); a queryset update sets the real date."""
    type(instance).objects.filter(pk=instance.pk).update(**{field: when})


def _agent_user(name):
    agent = Agent.objects.filter(name=name).select_related("user").first()
    return agent.user if agent else None


# Commercial.

TEMPLATES = [
    (
        "Software a la medida",
        "Propuesta para {client}\n\nAlcance: {offer}.\nInversion: {amount} {currency}, pagadera por hitos.\n"
        "Incluye levantamiento de requisitos, sprints de dos semanas y soporte de 30 dias.\n\nResponsable: {owner}.",
    ),
    (
        "Suscripcion de producto",
        "Hola {client},\n\nTe compartimos la propuesta de {offer}: {amount} {currency} al mes, "
        "con onboarding y capacitacion incluidos.\n\nQuedo atento, {owner}.",
    ),
    (
        "Renovacion anual",
        "Renovacion de {offer} para {client} por {amount} {currency} al ano, con 10% de descuento por pago anticipado.",
    ),
]

PROPOSAL_STATUS = {
    "new": Proposal.Status.DRAFT,
    "conversation": Proposal.Status.PENDING,
    "proposal": Proposal.Status.SENT,
    "won": Proposal.Status.ACCEPTED,
    "lost": Proposal.Status.REJECTED,
}


def _offer(opportunity):
    item = opportunity.product or opportunity.service
    return item.name if item else "servicios de Lumina W"


def _commercial(ctx, opportunities):
    now, owner, sales = ctx.now, ctx.owner, ctx.people.get("sales")
    templates = [ProposalTemplate.objects.create(name=name, body=body) for name, body in TEMPLATES]
    templates.append(ProposalTemplate.objects.create(name="Piloto de 60 dias (archivada)", body="Piloto para {client}.", active=False))

    proposals = []
    for index, opportunity in enumerate(opportunities):
        status = PROPOSAL_STATUS.get(opportunity.stage, Proposal.Status.DRAFT)
        if opportunity.stage == "conversation" and index % 2:
            status = Proposal.Status.APPROVED
        created = now - timedelta(days=150 - index * 17)
        template = templates[0] if opportunity.service_id else templates[1]
        proposal = Proposal.objects.create(
            opportunity=opportunity, template=template, title=f"Propuesta {_offer(opportunity)} para {opportunity.party_name}"[:200],
            status=status, valid_until=(created + timedelta(days=45)).date(), drafted_by_agent=index % 3 == 0, created_by=sales,
        )
        if status in {Proposal.Status.APPROVED, Proposal.Status.SENT, Proposal.Status.ACCEPTED, Proposal.Status.REJECTED}:
            proposal.approved_by, proposal.approved_at = owner, created + timedelta(days=2)
        if status in {Proposal.Status.SENT, Proposal.Status.ACCEPTED, Proposal.Status.REJECTED}:
            proposal.sent_at = created + timedelta(days=3)
        if status in {Proposal.Status.ACCEPTED, Proposal.Status.REJECTED}:
            proposal.decided_at = created + timedelta(days=12)
        proposal.save()
        versions = 1 + index % 3
        for number in range(1, versions + 1):
            amount = opportunity.amount * (Decimal("1.10") - Decimal("0.05") * number)
            version = ProposalVersion.objects.create(
                proposal=proposal, number=number,
                body=template.body.format(client=opportunity.party_name, offer=_offer(opportunity), amount=f"{amount:,.0f}", currency="COP", owner="Valeria Demo Gomez"),
                amount=amount.quantize(Decimal("1")), currency="COP", created_by=sales,
                notes="Primera version" if number == 1 else f"Ajuste de alcance solicitado por el cliente (v{number})",
            )
            _backdate(version, created + timedelta(days=number - 1))
        _backdate(proposal, created)
        proposals.append(proposal)

    lost = next((p for p in proposals if p.status == Proposal.Status.REJECTED), proposals[0])
    withdrawn = Proposal.objects.create(
        opportunity=lost.opportunity, template=templates[2], title=f"Propuesta alternativa para {lost.opportunity.party_name}"[:200],
        status=Proposal.Status.WITHDRAWN, valid_until=(now - timedelta(days=20)).date(), created_by=sales,
    )
    ProposalVersion.objects.create(proposal=withdrawn, number=1, body="Version reducida del alcance (retirada).", amount=Decimal("3200000"), currency="COP", created_by=sales, notes="Primera version")

    today = now.date()
    contracts = []
    for proposal in [p for p in proposals if p.status == Proposal.Status.ACCEPTED]:
        opportunity = proposal.opportunity
        contracts.append(Contract.objects.create(
            client=opportunity.client, opportunity=opportunity, proposal=proposal, product=opportunity.product, service=opportunity.service,
            title=f"Contrato {_offer(opportunity)} - {opportunity.client.name}"[:200], status=Contract.Status.ACTIVE,
            start_date=today - timedelta(days=90 - len(contracts) * 30), end_date=today + timedelta(days=180),
            renewal_date=today + timedelta(days=20 + len(contracts) * 60), auto_renew=bool(len(contracts) % 2), notice_days=30,
            value=opportunity.amount, currency="COP", billing=Billing.ONE_OFF if opportunity.service_id else Billing.MONTHLY,
            notes="Pago por hitos: 40% inicio, 30% entrega parcial, 30% cierre.",
        ))
    clients, products = ctx.clients, ctx.products
    contracts.append(Contract.objects.create(
        client=clients[0], product=products[0] if products else None, title=f"Suscripcion anual - {clients[0].name}",
        status=Contract.Status.ACTIVE, start_date=today - timedelta(days=150), renewal_date=today + timedelta(days=215),
        auto_renew=True, value=Decimal("1200"), currency="USD", billing=Billing.ANNUAL, notes="Facturado en USD por solicitud del cliente.",
    ))
    contracts.append(Contract.objects.create(
        client=clients[2], title=f"Soporte mensual - {clients[2].name}", status=Contract.Status.ACTIVE,
        start_date=today - timedelta(days=120), renewal_date=today + timedelta(days=10), notice_days=30,
        value=Decimal("1800000"), currency="COP", billing=Billing.MONTHLY, notes="Renovacion proxima: revisar alcance.",
    ))
    contracts.append(Contract.objects.create(
        client=clients[4], title=f"Implementacion inicial - {clients[4].name}", status=Contract.Status.ENDED,
        start_date=today - timedelta(days=200), end_date=today - timedelta(days=60), value=Decimal("9500000"), currency="COP",
    ))
    contracts.append(Contract.objects.create(
        client=clients[5], title=f"Borrador de contrato - {clients[5].name}", status=Contract.Status.DRAFT,
        start_date=today + timedelta(days=14), value=Decimal("2400000"), currency="COP", billing=Billing.QUARTERLY,
    ))
    contracts.append(Contract.objects.create(
        client=clients[6], title=f"Piloto cancelado - {clients[6].name}", status=Contract.Status.CANCELLED,
        start_date=today - timedelta(days=100), end_date=today - timedelta(days=70), value=Decimal("1500000"), currency="COP",
    ))

    demos = [
        (0, -40, Demo.Outcome.DONE, "Mostramos el tablero de produccion; pidieron integracion con su ERP."),
        (1, -25, Demo.Outcome.DONE, "Interes alto; solicitan propuesta por fases."),
        (2, -12, Demo.Outcome.NO_SHOW, "No se conectaron; reagendar."),
        (4, -30, Demo.Outcome.CANCELLED, "El cliente pauso la compra."),
        (5, 3, Demo.Outcome.SCHEDULED, "Demo con el equipo de operaciones."),
        (6, 8, Demo.Outcome.SCHEDULED, "Demo tecnica con TI."),
    ]
    for index, days, outcome, notes in demos:
        opportunity = opportunities[index % len(opportunities)]
        Demo.objects.create(
            opportunity=opportunity, scheduled_at=now + timedelta(days=days, hours=2), outcome=outcome, notes=notes,
            attendees=f"{opportunity.client.contact_name if opportunity.client else 'Contacto'}, Valeria Demo Gomez", created_by=sales,
        )

    sales_agent = _agent_user("Sales")
    for index, lead in enumerate(Lead.objects.order_by("id")[:7]):
        fit = index % 3 != 2
        stopped = index == 5
        outreach = LeadOutreach.objects.create(
            lead=lead, score=82 - index * 9 if fit else 25, fit=fit, language="es",
            summary=f"{lead.company}: {lead.site_count} sedes, {lead.person_count} personas. " + ("Buen encaje con el plan profesional." if fit else "Operacion muy pequena para el producto hoy."),
            recommended_plan="Profesional" if fit else "", emails_sent=min(index % 3 + 1, 3) if fit else 0,
            next_email_at=None if stopped or not fit else now + timedelta(days=index + 1),
            stopped_at=now - timedelta(days=2) if stopped else None, stop_reason="replied" if stopped else ("not_a_fit" if not fit else ""),
        )
        if not fit:
            continue
        for step in range(1, outreach.emails_sent + 1):
            status = LeadEmail.Status.FAILED if index == 4 and step == 2 else LeadEmail.Status.SENT
            LeadEmail.objects.create(
                lead=lead, step=step, status=status, sent_at=now - timedelta(days=10 - step * 3) if status == LeadEmail.Status.SENT else None,
                subject=f"{lead.company}: como ordenar tu operacion" if step == 1 else f"Seguimiento {step}: {lead.company}",
                body=f"Hola {lead.name},\n\nGracias por escribirnos. Te cuento como lo resolvemos para operaciones como la tuya (correo ficticio).",
                error="Buzon del destinatario lleno (simulado)." if status == LeadEmail.Status.FAILED else "",
            )
        LeadEmail.objects.create(
            lead=lead, step=outreach.emails_sent + 1, status=LeadEmail.Status.DRAFT,
            subject=f"Ultimo seguimiento: {lead.company}", body=f"Hola {lead.name}, ¿agendamos 20 minutos esta semana? (borrador del agente)",
        )

    leads = list(Lead.objects.order_by("id")[:2])
    chats = [
        ("+573005550201", "Carolina Demo", "Lacteos del Valle (demo)", leads[0] if leads else None, False, None, [
            ("inbound", "Hola, quiero saber el precio del plan para 3 fincas", True),
            ("outbound", "¡Hola Carolina! El plan Profesional cubre hasta 5 sedes. ¿Cuantas personas lo usarian?", False),
            ("inbound", "Unas 12 personas", True),
            ("outbound", "Perfecto. Te envio la propuesta por correo y agendamos una demo.", False),
        ]),
        ("+573005550202", "Ricardo Demo", "Constructora Altos (demo)", leads[1] if len(leads) > 1 else None, True, None, [
            ("inbound", "Necesito software para controlar inventario de obra", True),
            ("outbound", "Te comunico con Valeria de nuestro equipo comercial.", False),
            ("inbound", "Gracias, quedo atento", False),
        ]),
        ("+573005550203", "", "", None, False, now - timedelta(days=5), [
            ("inbound", "Info", True),
            ("outbound", "¡Hola! ¿Sobre que producto te gustaria informacion?", False),
            ("inbound", "No me interesa, gracias. STOP", False),
        ]),
        ("+573005550204", "Daniela Demo", "Floristeria Rosa (demo)", None, False, None, [
            ("inbound", "Buenas tardes, ¿tienen soporte en fines de semana?", False),
        ]),
    ]
    product = products[0] if products else None
    for index, (wa_id, name, company, lead, takeover, opted_out, messages) in enumerate(chats):
        contact = WhatsAppContact.objects.create(
            wa_id=wa_id, profile_name=name or "Usuario WhatsApp", name=name, company=company, product=product, lead=lead,
            human_takeover=takeover, opted_out_at=opted_out, notes="Contacto ficticio de demostracion." if name else "",
            last_inbound_at=now - timedelta(days=index, hours=1),
        )
        for position, (direction, text, answered) in enumerate(messages):
            outbound = direction == "outbound"
            message = WhatsAppMessage.objects.create(
                contact=contact, direction=direction, wa_message_id=f"wamid.demo.{index}.{position}", text=text, answered=answered,
                status=(WhatsAppMessage.Status.READ if position % 2 else WhatsAppMessage.Status.DELIVERED) if outbound else WhatsAppMessage.Status.RECEIVED,
                sent_by=(ctx.people.get("sales") if takeover else sales_agent) if outbound else None,
            )
            _backdate(message, now - timedelta(days=index, hours=3 - position * 0.5))
    return contracts


# Projects.

STORIES = [
    ("Inicio de sesion con correo y contrasena", 3, "done"),
    ("Panel de inventario por sede", 5, "done"),
    ("Exportar reportes a Excel", 3, "done"),
    ("Alertas de stock minimo por correo", 5, "in_progress"),
    ("Roles y permisos por usuario", 8, "in_progress"),
    ("Integracion con facturacion electronica", 8, "todo"),
    ("Historial de movimientos con filtros", 3, "todo"),
    ("App movil para registros en campo", 13, "todo"),
]


def _story(project, sprint, rank, title, points, status, assignee, owner, now, by_agent):
    done = status == "done"
    task = Task.objects.create(
        title=title, description=f"Historia de usuario del proyecto {project.name}.", department=Department.ENGINEERING,
        product=project.product, assignee=assignee, priority=Priority.HIGH if points >= 8 else Priority.MEDIUM,
        status=status, due_date=sprint.end_date if sprint else None, created_by=owner,
        completed_at=now - timedelta(days=20 - rank) if done else None, completed_by=assignee if done else None,
    )
    return Story.objects.create(
        project=project, task=task, sprint=sprint, points=points, rank=rank, written_by_agent=by_agent,
        acceptance_criteria=["Funciona en movil y escritorio", "Tiene pruebas automatizadas", "El cliente lo valida en staging"],
        estimate_hours=Decimal(points * 4), actual_hours=Decimal(points * 4 + rank % 3) if done else None,
    )


def _projects(ctx, opportunities, contracts):
    now, owner, today = ctx.now, ctx.owner, ctx.now.date()
    dev, design, success = ctx.people.get("dev"), ctx.people.get("design"), ctx.people.get("success")
    dev_agent, qa_agent, product_agent = _agent_user("Dev"), _agent_user("QA"), _agent_user("Product")
    won = [o for o in opportunities if o.stage == "won"]
    contract_by_opportunity = {c.opportunity_id: c for c in contracts if c.opportunity_id}
    clients, products, services = ctx.clients, ctx.products, ctx.services

    specs = [
        (won[0] if won else None, clients[3], ClientProject.Status.ACTIVE, -75, 45, "Sistema de inventario multi-sede"),
        (won[1] if len(won) > 1 else None, clients[7], ClientProject.Status.PLANNING, 10, 120, "Portal de arriendos en linea"),
        (None, clients[2], ClientProject.Status.DONE, -170, -40, "Agenda de citas y recordatorios"),
        (None, clients[5], ClientProject.Status.ON_HOLD, -60, 60, "Rastreo de flota en tiempo real"),
    ]
    projects = []
    for opportunity, client, status, start, target, name in specs:
        project = ClientProject.objects.create(
            name=f"{client.name}: {name}"[:160], client=client, opportunity=opportunity, contract=contract_by_opportunity.get(opportunity.pk) if opportunity else None,
            product=opportunity.product if opportunity else None, service=(opportunity.service if opportunity else (services[0] if services else None)),
            status=status, description=f"{name} para {client.name}.", sprint_length_days=14,
            requirements="Usuarios por rol, reportes exportables, acceso desde movil, integracion con su sistema contable.",
            start_date=today + timedelta(days=start), target_date=today + timedelta(days=target),
            budget=opportunity.amount if opportunity else Decimal("18000000"), currency="COP",
            estimated_hours=Decimal("320"), hourly_cost=Decimal("85000"), created_by=owner,
        )
        _backdate(project, now + timedelta(days=start - 5))
        for user, role in [(owner, Member.Role.PRODUCT_OWNER), (success, Member.Role.SCRUM_MASTER), (dev, Member.Role.DEVELOPER),
                           (design, Member.Role.DESIGNER), (dev_agent, Member.Role.DEVELOPER), (qa_agent, Member.Role.QA)]:
            if user is not None:
                Member.objects.create(project=project, user=user, role=role)
        projects.append(project)

    active, planning, done, on_hold = projects
    sprint_plan = {
        active: [("closed", -75), ("closed", -61), ("closed", -47), ("active", -5), ("planned", 9)],
        planning: [("planned", 10)],
        done: [("closed", -170), ("closed", -156), ("closed", -142)],
        on_hold: [("closed", -60), ("review", -46)],
    }
    goals = ["Base del sistema y autenticacion", "Inventario y reportes", "Alertas y permisos", "Integraciones", "Version movil"]
    for project, plan in sprint_plan.items():
        sprints = []
        for number, (status, offset) in enumerate(plan, start=1):
            start = today + timedelta(days=offset)
            closed = status == "closed"
            sprint = Sprint.objects.create(
                project=project, number=number, goal=goals[(number - 1) % len(goals)], start_date=start, end_date=start + timedelta(days=13),
                status=status, closed_at=now + timedelta(days=offset + 14) if closed else None,
                review_notes="El cliente aprobo la demo del sprint." if closed else "",
                went_well="Buena comunicacion con el cliente." if closed else "", to_improve="Estimar mejor las integraciones." if closed else "",
                action_items="Agregar pruebas de integracion antes del review." if closed else "",
            )
            sprints.append(sprint)
        rank = 1
        for index, (title, points, status) in enumerate(STORIES):
            if project is planning and index > 2:
                break
            if project is done:
                status = "done"
            closed_sprints = [s for s in sprints if s.status == Sprint.Status.CLOSED]
            open_sprints = [s for s in sprints if s.status != Sprint.Status.CLOSED]
            if status == "done" and closed_sprints:
                sprint = closed_sprints[index % len(closed_sprints)]
            elif status == "in_progress" and open_sprints:
                sprint = open_sprints[0]
            else:
                sprint = open_sprints[-1] if open_sprints and index % 2 else None
            assignee = [dev, dev_agent, design][index % 3]
            _story(project, sprint, rank, title, points, status, assignee, owner, now, by_agent=product_agent is not None and index % 2 == 1)
            rank += 1
        for sprint in [s for s in sprints if s.status in (Sprint.Status.CLOSED, Sprint.Status.REVIEW)]:
            report_status = [SprintReport.Status.SENT, SprintReport.Status.APPROVED, SprintReport.Status.DRAFT][sprint.number % 3]
            if sprint.status == Sprint.Status.REVIEW:
                report_status = SprintReport.Status.DRAFT
            approved = report_status != SprintReport.Status.DRAFT
            SprintReport.objects.create(
                sprint=sprint, status=report_status, written_by_agent=sprint.number % 2 == 1,
                body=f"Sprint {sprint.number} de {project.name}\n\nObjetivo: {sprint.goal}.\nCompletado: historias planeadas, demo aprobada.\nRiesgos: ninguno critico.",
                approved_by=owner if approved else None, approved_at=sprint.closed_at if approved else None,
                sent_at=sprint.closed_at + timedelta(days=1) if report_status == SprintReport.Status.SENT and sprint.closed_at else None,
            )

    for project in projects:
        base = project.start_date
        for index, (title, offset) in enumerate([("Documento de requisitos", 10), ("Prototipo navegable", 30), ("Version beta en staging", 60), ("Salida a produccion", 90)]):
            due = base + timedelta(days=offset)
            passed = due < today and project.status != ClientProject.Status.PLANNING
            status = Deliverable.Status.ACCEPTED if passed and index < 2 else (Deliverable.Status.DELIVERED if passed else Deliverable.Status.PENDING)
            Deliverable.objects.create(
                project=project, title=title, due_date=due, status=status, url="https://example.com/entregables/demo" if passed else "",
                delivered_at=due - timedelta(days=1) if passed else None,
            )
        for title, offset in [("Kickoff con el cliente", 0), ("Demo intermedia", 45), ("Cierre del proyecto", 100)]:
            when = base + timedelta(days=offset)
            Milestone.objects.create(project=project, title=title, date=when, reached=when < today and project.status != ClientProject.Status.PLANNING)
    return projects


# Finance.


def _finance(ctx, contracts, projects):
    now, owner, today = ctx.now, ctx.owner, ctx.now.date()
    finance_user = ctx.people.get("finance")
    products = ctx.products
    for offset in range(-7, 1):
        ExchangeRate.objects.get_or_create(date=_month_start(today, offset), currency="USD", defaults={"cop_per_unit": Decimal("4050") + offset * 15, "source": "trm"})
    for days in range(30):
        day = today - timedelta(days=days)
        ExchangeRate.objects.get_or_create(date=day, currency="USD", defaults={"cop_per_unit": Decimal("4010.50") + (days * 37 % 90) - 45, "source": "trm"})
        if days % 7 == 0:
            ExchangeRate.objects.get_or_create(date=day, currency="EUR", defaults={"cop_per_unit": Decimal("4380.00") + days, "source": "manual"})

    by_client = {p.client_id: p for p in projects}
    invoice_specs = [
        # (client index, months ago, days to pay or status, amount, currency, concept)
        (3, 5, "paid", "7200000", "COP", "Anticipo 40% - sistema de inventario"),
        (2, 5, "paid", "1800000", "COP", "Soporte mensual"),
        (0, 5, "paid", "1200", "USD", "Suscripcion anual"),
        (2, 4, "paid", "1800000", "COP", "Soporte mensual"),
        (4, 4, "paid", "4750000", "COP", "Cierre implementacion inicial"),
        (2, 3, "paid", "1800000", "COP", "Soporte mensual"),
        (3, 3, "paid", "5400000", "COP", "Entrega parcial 30% - inventario"),
        (2, 2, "paid", "1800000", "COP", "Soporte mensual"),
        (7, 2, "void", "2500000", "COP", "Factura anulada por error en NIT"),
        (2, 1, "issued_overdue", "1800000", "COP", "Soporte mensual"),
        (6, 1, "issued_overdue", "950000", "COP", "Horas adicionales de consultoria"),
        (3, 0, "issued", "5400000", "COP", "Entrega beta - inventario"),
        (2, 0, "issued", "1800000", "COP", "Soporte mensual"),
        (7, 0, "draft", "6000000", "COP", "Anticipo portal de arriendos"),
    ]
    contract_by_client = {}
    for contract in contracts:
        contract_by_client.setdefault(contract.client_id, contract)
    for number, (client_index, months_ago, status, amount, currency, concept) in enumerate(invoice_specs, start=1):
        client = ctx.clients[client_index]
        issue = min(_month_start(today, -months_ago) + timedelta(days=4), today)
        if status == "issued_overdue":
            issue, due = today - timedelta(days=45 - number), today - timedelta(days=15 - number)
        else:
            due = issue + timedelta(days=30)
        paid = status == "paid"
        Invoice.objects.create(
            number=f"LW-{issue.year}-{number:04d}", client=client, project=by_client.get(client.pk), contract=contract_by_client.get(client.pk),
            product=products[0] if currency == "USD" and products else None, concept=concept, issue_date=issue, due_date=due,
            amount=Decimal(amount), currency=currency, status="issued" if status.startswith("issued") else status,
            paid_on=issue + timedelta(days=12 + number % 10) if paid else None, created_by=finance_user,
            notes="Dato ficticio de demostracion.",
        )

    expense_specs = [
        (5, "Servidor VPS de produccion", "infrastructure", "Hetzner (demo)", "38", "USD", "paid"),
        (5, "Nomina del mes", "payroll", "", "18500000", "COP", "paid"),
        (4, "Licencias de Figma", "software", "Figma (demo)", "45", "USD", "paid"),
        (4, "Nomina del mes", "payroll", "", "18500000", "COP", "paid"),
        (3, "Consumo de API de IA", "ai", "Anthropic (demo)", "210", "USD", "paid"),
        (3, "Nomina del mes", "payroll", "", "19200000", "COP", "paid"),
        (2, "Campana en redes sociales", "marketing", "Agencia Creativa (demo)", "2500000", "COP", "paid"),
        (2, "Nomina del mes", "payroll", "", "19200000", "COP", "paid"),
        (1, "Contratista frontend por horas", "contractors", "Freelancer Demo", "4200000", "COP", "paid"),
        (1, "Retencion en la fuente", "taxes", "DIAN (demo)", "1350000", "COP", "approved"),
        (0, "Coworking del mes", "office", "Coworking Centro (demo)", "900000", "COP", "requested"),
        (0, "Dominio y certificados", "infrastructure", "Registrador (demo)", "60", "USD", "requested"),
        (0, "Feria agro en Neiva", "marketing", "Corferias (demo)", "3800000", "COP", "rejected"),
        (0, "Pruebas de seguridad externas", "contractors", "AppSec Partners (demo)", "6500000", "COP", "requested"),
    ]
    for index, (months_ago, description, category, provider, amount, currency, status) in enumerate(expense_specs):
        day = min(_month_start(today, -months_ago) + timedelta(days=2 + index % 20), today)
        decided = status in {"approved", "paid", "rejected"}
        Expense.objects.create(
            date=day, description=description, category=category, provider=provider, amount=Decimal(amount), currency=currency,
            product=products[index % len(products)] if products and category in {"infrastructure", "ai"} else None,
            project=projects[0] if category == "contractors" else None, status=status, requested_by=finance_user or owner,
            approved_by=owner if status in {"approved", "paid"} else None, approved_at=now - timedelta(days=months_ago * 30) if decided else None,
            paid_on=min(day + timedelta(days=3), today) if status == "paid" else None,
            notes="Rechazado: fuera del presupuesto del trimestre." if status == "rejected" else "",
        )

    for offset, income, costs in [(-3, "16950000", "24100000"), (-2, "9550000", "22150000"), (-1, "6600000", "23700000")]:
        month = _month_start(today, offset)
        FinanceReport.objects.create(
            month=month, written_by_agent=offset != -3,
            facts={"month": month.isoformat(), "income_cop": income, "costs_cop": costs, "net_cop": str(Decimal(income) - Decimal(costs)), "invoices_paid": 2, "expenses_waiting_approval": 1},
            body=f"Informe financiero de {month:%Y-%m}\n\nIngresos: {income} COP. Costos: {costs} COP.\n"
                 "La nomina sigue siendo el mayor costo; la cartera vencida esta concentrada en dos clientes.",
            anomalies=["Dos facturas vencidas a mas de 15 dias."] if offset == -1 else [],
        )


# Executive.

KPIS = [
    ("ingresos-mes", "Ingresos del mes", "revenue_cop", KPI.Unit.COP, KPI.Direction.HIGHER, "20000000", [9.5, 12.0, 16.9, 9.5, 6.6, 7.2]),
    ("costos-mes", "Costos del mes", "costs_cop", KPI.Unit.COP, KPI.Direction.LOWER, "22000000", [21.0, 22.4, 24.1, 22.1, 23.7, 8.1]),
    ("pipeline-abierto", "Pipeline abierto", "pipeline_cop", KPI.Unit.COP, KPI.Direction.HIGHER, "60000000", [31.0, 38.5, 42.0, 47.3, 51.2, 54.0]),
    ("tasa-cierre", "Tasa de cierre", "win_rate", KPI.Unit.PERCENT, KPI.Direction.HIGHER, "40", [25, 33.33, 50, 0, 50, 100]),
    ("costo-ia", "Costo de IA (USD)", "ai_cost_usd", KPI.Unit.USD, KPI.Direction.LOWER, "300", [120, 145, 210, 188, 232, 96]),
    ("clientes-activos", "Clientes activos", "", KPI.Unit.COUNT, KPI.Direction.HIGHER, "12", [4, 5, 5, 6, 7, 7]),
    ("horas-facturables", "Horas facturables del equipo", "", KPI.Unit.COUNT, KPI.Direction.HIGHER, "400", [210, 260, 310, 290, 340, 150]),
]


def _executive(ctx):
    now, owner, today = ctx.now, ctx.owner, ctx.now.date()
    kpis = []
    for position, (key, name, metric, unit, direction, target, values) in enumerate(KPIS):
        kpi = KPI.objects.create(
            key=key, name=name, metric=metric, unit=unit, direction=direction, target=Decimal(target), position=position,
            description=f"{name}. {'Calculado por Lumina OS.' if metric else 'Ingresado a mano cada mes.'}",
        )
        kpis.append(kpi)
        scale = Decimal(1_000_000) if unit == KPI.Unit.COP else Decimal(1)
        for offset, value in zip(range(-5, 1), values):
            KPIValue.objects.create(
                kpi=kpi, period=_month_start(today, offset), value=(Decimal(str(value)) * scale).quantize(Decimal("0.0001")),
                source=KPIValue.Source.COMPUTED if metric else KPIValue.Source.MANUAL,
                recorded_by=None if metric else owner, note="" if metric else "Dato ficticio de demostracion.",
            )
    products = ctx.products
    decisions = [
        ("Subir precios del plan Profesional 8%", "Los costos de infraestructura en USD subieron con la TRM.", "Se sube 8% a partir del proximo trimestre para clientes nuevos.",
         Decision.Status.DECIDED, kpis[0], products[0] if products else None, 60, -40),
        ("Contratar un desarrollador frontend", "El backlog de proyectos a la medida crece y dependemos de un contratista.", "",
         Decision.Status.PROPOSED, kpis[6], None, 14, -5),
        ("Pausar campana pagada en redes", "El costo por lead duplico el objetivo durante dos meses.", "Pausar y mover el presupuesto a contenido organico.",
         Decision.Status.DECIDED, kpis[1], None, 30, -70),
        ("Ofrecer descuento por pago anual", "Mejora la caja pero reduce el ingreso por cliente.", "Se ofrecio 15%; se revirtio porque bajo el margen sin subir conversiones.",
         Decision.Status.REVERSED, kpis[0], products[1] if len(products) > 1 else None, -10, -120),
    ]
    for title, context, text, status, kpi, product, review_days, created_days in decisions:
        decided = status != Decision.Status.PROPOSED
        decision = Decision.objects.create(
            title=title, context=context, decision=text, status=status, kpi=kpi, product=product,
            review_on=today + timedelta(days=review_days), created_by=owner,
            decided_by=owner if decided else None, decided_at=now + timedelta(days=created_days + 3) if decided else None,
        )
        _backdate(decision, now + timedelta(days=created_days))


def seed(ctx):
    if Proposal.objects.exists():
        return
    opportunities = list(Opportunity.objects.select_related("client", "product", "service").order_by("id"))
    if not opportunities or not ctx.clients:
        return
    with transaction.atomic():
        contracts = _commercial(ctx, opportunities)
        projects = _projects(ctx, opportunities, contracts)
        _finance(ctx, contracts, projects)
        _executive(ctx)
