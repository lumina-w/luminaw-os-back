"""Objectives, tasks, runs, office conversation, schedules, triggers, events, briefings, knowledge, handbook,
autonomy records, approvals, invitations and the change log. Rows are created with the ORM only: no engine side
effects, no queue jobs, no email and no external calls."""
import hashlib
import secrets
from datetime import timedelta
from decimal import Decimal

from autonomy.models import AgentEvaluation, ModelRoute, Promotion, RunReview, WorkflowRun
from governance.models import Agent, Approval, ChangeRecord, Invitation
from handbook.models import HandbookArticle, HandbookSection
from knowledgebase.models import Chunk, Entry, Question
from knowledgebase.text import chunks as split_chunks
from knowledgebase.text import terms
from orchestration.models import Briefing, KnowledgeDocument
from work.models import AgentMessage, Event, Objective, Run, Schedule, Task, Trigger

MODEL = "claude-sonnet-4-5"
SMALL_MODEL = "claude-haiku-4-5"


def _backdate(instance, **fields):
    """auto_now_add and auto_now ignore values passed on create, so dates are set afterwards."""
    type(instance).objects.filter(pk=instance.pk).update(**fields)
    for name, value in fields.items():
        setattr(instance, name, value)


def _agents():
    return {agent.name: agent for agent in Agent.objects.select_related("user")}


def _product(ctx, index):
    return ctx.products[index % len(ctx.products)] if ctx.products else None


def _cost(model, input_tokens, output_tokens):
    if model == SMALL_MODEL:
        return (Decimal(input_tokens) * Decimal("0.000001") + Decimal(output_tokens) * Decimal("0.000005")).quantize(Decimal("0.0001"))
    return (Decimal(input_tokens) * Decimal("0.000003") + Decimal(output_tokens) * Decimal("0.000015")).quantize(Decimal("0.0001"))


OBJECTIVES = [
    ("Lanzar el modulo de facturacion electronica en TerraCore", "Cumplir la resolucion DIAN y habilitar facturas desde la app.", "running"),
    ("Reducir el churn de Mikairo por debajo del 3%", "Analizar cancelaciones del trimestre y proponer acciones de retencion.", "running"),
    ("Migrar OKroot a la nueva version del sistema de diseno", "Todas las pantallas con w-ui v0.2 y sin componentes duplicados.", "proposed"),
    ("Cerrar el trimestre con reporte financiero consolidado", "Ingresos, costos de IA y rentabilidad por producto.", "done"),
    ("Campana de lanzamiento de Lumina W en Huila", "Ferias cafeteras, landing y seguimiento comercial.", "approved"),
    ("Piloto de app movil offline para fincas", "Validar con dos clientes antes de invertir mas.", "cancelled"),
    ("Documentar procesos internos en el handbook", "Que cada persona nueva encuentre como trabajamos.", "draft"),
]

# (objective index, title, department, person key or agent name, status, priority, due offset days)
TASKS = [
    (0, "Definir el modelo de datos de facturas", "engineering", "dev", "done", "high", -40),
    (0, "Integrar el proveedor tecnologico de la DIAN", "engineering", "Dev", "in_progress", "critical", 5),
    (0, "Pruebas end to end de emision de factura", "engineering", "QA", "todo", "high", 12),
    (0, "Disenar la pantalla de facturas", "design", "design", "done", "medium", -25),
    (0, "Obtener certificado de firma digital", "operations", "finance", "blocked", "critical", -3),
    (1, "Analizar las 14 cancelaciones del trimestre", "customer_success", "Support", "done", "high", -20),
    (1, "Llamar a los 5 clientes con riesgo alto", "customer_success", "success", "in_progress", "high", -2),
    (1, "Proponer descuento de renovacion anual", "commercial", "Sales", "todo", "medium", 8),
    (1, "Encuesta de satisfaccion a clientes activos", "customer_success", "success", "cancelled", "low", -10),
    (3, "Conciliar ingresos de octubre y noviembre", "finance", "finance", "done", "high", -15),
    (3, "Calcular costo de IA por producto", "finance", "Finance", "done", "medium", -12),
    (3, "Redactar el reporte para el owner", "finance", "Finance", "done", "medium", -8),
    (4, "Plan de contenidos para ferias cafeteras", "marketing", "Marketing", "in_progress", "medium", 10),
    (4, "Landing de la campana con UTM", "marketing", "design", "todo", "medium", 18),
    (4, "Lista de prospectos en Huila", "commercial", "sales", "blocked", "high", -5),
    (5, "Prototipo de sincronizacion offline", "engineering", "dev", "cancelled", "medium", -30),
    (None, "Renovar el dominio de mikairo.co", "operations", "Ops", "todo", "high", -1),
    (None, "Revisar alertas de seguridad de dependencias", "engineering", "dev", "todo", "medium", 3),
    (None, "Actualizar la tarifa del plan Pro en el catalogo", "commercial", "sales", "done", "low", -6),
    (None, "Preparar demo para Clinica Andina", "commercial", "sales", "in_progress", "high", 2),
]


def _objectives_and_tasks(ctx, agents):
    objectives = []
    for index, (title, description, status) in enumerate(OBJECTIVES):
        created = ctx.now - timedelta(days=85 - index * 9)
        plan = None
        if status in ("proposed", "approved", "running", "done"):
            plan = [
                {"key": f"step{n}", "title": f"Paso {n} de {title[:60]}", "description": "Propuesto por el orquestador (demo).",
                 "department": "engineering", "agent": "Dev" if n == 1 else None, "acceptance_criteria": ["Evidencia enlazada"],
                 "depends_on": [f"step{n - 1}"] if n > 1 else [], "action": "", "params": {}}
                for n in (1, 2, 3)
            ]
        objective = Objective.objects.create(
            title=title, description=description, status=status, product=_product(ctx, index), plan=plan,
            report="Objetivo cumplido: reporte entregado y aprobado por el owner (demo)." if status == "done" else "",
            created_by=ctx.owner, completed_at=created + timedelta(days=30) if status == "done" else None,
        )
        _backdate(objective, created_at=created)
        objectives.append(objective)

    existing = set(Task.objects.values_list("title", flat=True))
    tasks = []
    today = ctx.now.date()
    for index, (objective_index, title, department, who, status, priority, due) in enumerate(TASKS):
        if title in existing:
            continue
        assignee = ctx.people.get(who) or (agents[who].user if who in agents else ctx.owner)
        created = ctx.now - timedelta(days=max(5, 60 - index * 3))
        done = status == "done"
        task = Task.objects.create(
            title=title, description=f"{title} (dato ficticio).", objective=objectives[objective_index] if objective_index is not None else None,
            department=department, product=_product(ctx, index), assignee=assignee, priority=priority, status=status,
            due_date=today + timedelta(days=due), created_by=ctx.owner,
            evidence=[{"label": "Pull request", "url": f"https://github.com/example/demo/pull/{100 + index}"}] if done else [],
            completed_at=created + timedelta(days=4) if done else None, completed_by=assignee if done else None,
        )
        _backdate(task, created_at=created)
        tasks.append(task)
    if len(tasks) > 2:
        tasks[2].depends_on.add(tasks[1])
    return objectives, tasks


RUN_SPECS = [
    # (agent, source, status, model, input, output, title)
    ("Dev", "github", "succeeded", MODEL, 182_000, 21_500, "Integrar proveedor DIAN"),
    ("Dev", "github", "failed", MODEL, 95_000, 8_200, "Corregir migracion de facturas"),
    ("QA", "github", "succeeded", MODEL, 64_000, 6_100, "Validar flujo de facturas en dev"),
    ("Orchestrator", "worker", "succeeded", MODEL, 12_400, 2_300, "Plan para reducir churn"),
    ("Ops", "worker", "succeeded", SMALL_MODEL, 8_900, 1_400, "Daily briefing"),
    ("Ops", "worker", "succeeded", SMALL_MODEL, 9_100, 1_500, "Daily briefing"),
    ("Finance", "worker", "succeeded", MODEL, 22_000, 4_800, "Reporte financiero trimestral"),
    ("Support", "worker", "succeeded", MODEL, 18_500, 3_900, "Analisis de cancelaciones"),
    ("Sales", "worker", "succeeded", SMALL_MODEL, 6_200, 1_100, "Primer correo a prospecto"),
    ("Marketing", "worker", "running", MODEL, 4_000, 0, "Calendario editorial de diciembre"),
    ("Dev", "github", "queued", "", 0, 0, "Pruebas end to end de facturas"),
    ("Product", "worker", "cancelled", MODEL, 3_000, 200, "Historias de usuario OKroot"),
]


def _runs(ctx, agents, tasks):
    runs = []
    for index, (name, source, status, model, input_tokens, output_tokens, title) in enumerate(RUN_SPECS):
        agent = agents.get(name)
        started = ctx.now - timedelta(days=70 - index * 6, hours=index)
        finished = started + timedelta(minutes=4 + index * 3) if status in Run.FINISHED else None
        task = tasks[index % len(tasks)] if tasks and source == "github" else None
        run = Run.objects.create(
            task=task, agent=agent, source=source, status=status, started_at=started, finished_at=finished,
            action="" if source == "github" else "agents.daily_briefing" if name == "Ops" else "", model=model,
            input_tokens=input_tokens, output_tokens=output_tokens, cache_read_tokens=input_tokens // 3,
            cache_write_tokens=input_tokens // 10, cost_usd=_cost(model, input_tokens, output_tokens), title=title,
            external_id=f"demo-{900000 + index}" if source == "github" else "",
            url=f"https://github.com/example/demo/actions/runs/{900000 + index}" if source == "github" else "",
            error="Fallo la migracion 0042 en CI (demo)." if status == "failed" else "",
            evidence=[{"label": "PR", "url": f"https://github.com/example/demo/pull/{200 + index}"}] if status == "succeeded" and source == "github" else [],
            interventions=[{"text": "Usa la libreria de firma existente.", "at": started.isoformat()}] if index == 1 else [],
            output={"summary": f"{title}: completado (demo)."} if status == "succeeded" else None,
        )
        runs.append(run)
    return runs


def _messages(ctx, agents, tasks, runs):
    conversation = [
        ("Dev", "to_agent", "text", "Arranca con la integracion de la DIAN, prioridad critica.", {}),
        ("Dev", "from_agent", "accepted", "", {"issue": "example/terracore-back#311"}),
        ("Dev", "from_agent", "started", "", {"title": "Integrar proveedor DIAN"}),
        ("Dev", "from_agent", "pr_opened", "", {"number": 312}),
        ("Dev", "from_agent", "handed_off", "", {"to": "QA"}),
        ("QA", "from_agent", "succeeded", "", {"title": "Validar flujo de facturas en dev"}),
        ("Orchestrator", "to_agent", "text", "Propon un plan para bajar el churn de Mikairo.", {}),
        ("Orchestrator", "from_agent", "succeeded", "", {"title": "Plan para reducir churn"}),
        ("Support", "to_agent", "text", "Resume los motivos de cancelacion del trimestre.", {}),
        ("Support", "from_agent", "text", "Los motivos principales fueron precio (6) y falta de soporte en campo (4).", {}),
        ("Finance", "from_agent", "failed", "", {"title": "Conciliacion bancaria", "error": "Faltaba el extracto de noviembre."}),
        ("Marketing", "to_agent", "text", "Prepara el calendario de diciembre para ferias cafeteras.", {}),
        ("Marketing", "from_agent", "started", "", {"title": "Calendario editorial de diciembre"}),
        ("Sales", "from_agent", "undelivered", "", {}),
    ]
    for index, (name, direction, kind, text, params) in enumerate(conversation):
        agent = agents.get(name)
        if agent is None:
            continue
        message = AgentMessage.objects.create(
            agent=agent, direction=direction, kind=kind, text=text, params=params,
            author=ctx.owner if direction == "to_agent" else None,
            task=tasks[1] if name == "Dev" and len(tasks) > 1 else None,
            run=runs[0] if name == "Dev" and direction == "from_agent" else None,
            url="https://github.com/example/terracore-back/pull/312" if kind in ("pr_opened", "handed_off") else "",
        )
        _backdate(message, created_at=ctx.now - timedelta(days=20, hours=-index * 3))


def _automation(ctx, agents):
    for name, cron, action, title, department, assignee in [
        ("Revision de tareas vencidas", "0 7 * * *", "work.check_overdue", "Revisar tareas vencidas", "operations", None),
        ("Briefing diario", "0 6 * * 1-5", "agents.daily_briefing", "Briefing diario del owner", "operations", None),
        ("Cierre contable mensual", "0 9 1 * *", "", "Cierre contable del mes", "finance", ctx.people.get("finance")),
        ("Revision semanal de pipeline", "0 8 * * 1", "", "Revisar pipeline comercial", "commercial", ctx.people.get("sales")),
    ]:
        schedule = Schedule.objects.create(
            name=name, cron=cron, action=action, task_title=title, department=department, assignee=assignee,
            created_by=ctx.owner, last_run_at=ctx.now - timedelta(days=1),
        )
        _backdate(schedule, created_at=ctx.now - timedelta(days=80))
    for name, event_name, title, department, assignee in [
        ("Oportunidad ganada abre kickoff", "opportunity.won", "Agendar kickoff con el cliente", "customer_success", ctx.people.get("success")),
        ("Ticket con SLA vencido", "ticket.sla_breached", "Atender ticket con SLA vencido", "customer_success", ctx.people.get("success")),
        ("Riesgo alto de churn", "customer.churn_risk_high", "Llamar al cliente en riesgo", "customer_success", ctx.people.get("success")),
        ("Fallo de sincronizacion", "integrations.sync_failed", "Revisar sincronizacion del producto", "engineering", ctx.people.get("dev")),
    ]:
        Trigger.objects.create(
            name=name, event_name=event_name, task_title=title, department=department, assignee=assignee,
            created_by=ctx.owner, last_fired_at=ctx.now - timedelta(days=3),
        )
    events = [
        ("task.completed", "work"), ("task.overdue", "work"), ("objective.completed", "work"), ("approval.requested", "governance"),
        ("approval.approved", "governance"), ("agent.dispatched", "hub"), ("agent.run_finished", "hub"),
        ("github.pull_request_merged", "hub"), ("objective.plan_proposed", "orchestration"), ("briefing.published", "orchestration"),
        ("opportunity.won", "commercial"), ("ticket.created", "support"), ("customer.churn_risk_high", "support"),
        ("agent.promotion_requested", "autonomy"),
    ]
    for index, (name, source) in enumerate(events):
        event = Event.objects.create(
            name=name, source=source, payload={"demo": True, "note": "Evento ficticio"}, product=_product(ctx, index),
            actor=ctx.owner, dispatched_at=ctx.now - timedelta(days=60 - index * 4),
        )
        _backdate(event, created_at=ctx.now - timedelta(days=60 - index * 4, minutes=1))


def _orchestration(ctx, runs):
    for repository, path, kind, title, content in [
        ("example/terracore-docs", "docs/facturacion.md", "docs", "Facturacion electronica", "Como emitir facturas desde TerraCore (demo)."),
        ("example/engineering-standards", "docs/agent-standard.md", "standards", "Estandar de agentes", "Ramas, commits y PRs para agentes (demo)."),
        ("example/os-back", "CLAUDE.md", "guide", "Guia del repositorio OS", "Comandos, arquitectura y convenciones (demo)."),
    ]:
        KnowledgeDocument.objects.create(repository=repository, path=path, kind=kind, sha=hashlib.sha1(path.encode()).hexdigest(), title=title, content=content)
    briefing_runs = [run for run in runs if run.title == "Daily briefing"]
    for offset in range(5):
        day = ctx.now.date() - timedelta(days=offset)
        Briefing.objects.create(
            date=day,
            facts={"date": day.isoformat(), "products_active": 4, "ci_failing": [], "open_pull_requests": 6 - offset,
                   "pending_approvals": 2, "plans_waiting": 1, "tasks_done_24h": 3 + offset, "tasks_failed_24h": [],
                   "agent_runs_24h": 7, "ai_cost_month_usd": "48.20", "renewals_14d": [], "deploy_or_uptime_alerts": [],
                   "security_alerts": {"high": 1}},
            summary="Dia estable: sin CI rojo, 2 aprobaciones esperan al owner y un plan por revisar (demo).",
            run=briefing_runs[offset] if offset < len(briefing_runs) else None,
            emailed_to=[ctx.owner.email] if ctx.owner.email else [],
        )


KNOWLEDGE = [
    ("manual:politica-vacaciones", "manual", "policy", "Politica de vacaciones",
     "Cada persona tiene 15 dias habiles de vacaciones al ano.\n\nSe solicitan con dos semanas de anticipacion al owner y quedan en el calendario compartido."),
    ("manual:contexto-negocio", "manual", "context", "Contexto del negocio",
     "Lumina W construye software para el agro y pymes en Colombia.\n\nSus productos son TerraCore, OKroot y Mikairo; los servicios incluyen desarrollo a la medida."),
    ("process:alta-cliente", "process", "procedure", "Alta de un cliente nuevo",
     "Cuando se gana una oportunidad se crea el cliente, se envia el contrato y se agenda el kickoff en menos de cinco dias."),
    ("github:example/terracore-docs/docs/facturacion.md", "github", "documentation", "Facturacion electronica en TerraCore",
     "La factura se emite desde el modulo de ventas.\n\nEl proveedor tecnologico valida la factura con la DIAN y devuelve el CUFE."),
]


def _knowledgebase(ctx, runs):
    entries = []
    for index, (ref, source, kind, title, content) in enumerate(KNOWLEDGE):
        entry = Entry.objects.create(
            ref=ref, source=source, kind=kind, title=title, content=content, product=_product(ctx, index) if source == "github" else None,
            owner=ctx.owner if index % 2 == 0 else ctx.people.get("finance"), url=f"https://example.com/kb/{index}",
            source_updated_at=ctx.now - timedelta(days=30 + index * 50), reviewed_at=ctx.now - timedelta(days=20 + index * 60),
        )
        for position, text in enumerate(split_chunks(content)):
            words = terms(text)
            Chunk.objects.create(entry=entry, position=position, text=text, terms=" ".join(words), length=len(words))
        entries.append(entry)
    worker_runs = [run for run in runs if run.source == "worker"]
    for index, (question, answer, answered, entry) in enumerate([
        ("Cuantos dias de vacaciones tengo?", "Tienes 15 dias habiles al ano [1].", True, entries[0]),
        ("Como se emite una factura en TerraCore?", "Desde el modulo de ventas; el proveedor la valida con la DIAN [1].", True, entries[3]),
        ("Cual es la politica de reembolsos?", "", False, None),
    ]):
        citations = [{"n": 1, "entry": entry.pk, "title": entry.title, "url": entry.url, "chunk": 0}] if entry else []
        item = Question.objects.create(
            question=question, answer=answer, answered=answered, citations=citations,
            asked_by=ctx.people.get("dev") if index else ctx.people.get("design"),
            run=worker_runs[index] if index < len(worker_runs) else None,
        )
        _backdate(item, created_at=ctx.now - timedelta(days=10 - index * 3))


HANDBOOK = [
    ("que-es-el-os", "What the OS is", "Que es el OS", 1, [
        ("bienvenida", "Welcome", "Bienvenida", "",
         "Lumina OS is where we run the company: products, clients, work and agents.\n\nStart with your tasks and the office.",
         "Lumina OS es donde operamos la empresa: productos, clientes, trabajo y agentes.\n\nEmpieza por tus tareas y la oficina."),
        ("oficina-virtual", "The virtual office", "La oficina virtual", "office",
         "Each agent has a desk. Write to an agent to give it work; it answers with status notes.",
         "Cada agente tiene un escritorio. Escribele a un agente para darle trabajo; responde con notas de estado."),
    ]),
    ("procesos", "Processes", "Procesos", 2, [
        ("tareas-y-objetivos", "Tasks and objectives", "Tareas y objetivos", "work",
         "An objective groups tasks. The orchestrator proposes a plan and the owner approves it.",
         "Un objetivo agrupa tareas. El orquestador propone un plan y el owner lo aprueba."),
        ("clientes-y-ventas", "Clients and sales", "Clientes y ventas", "crm",
         "Every opportunity has an owner, an amount and a next action.\n\nWon opportunities open a kickoff task.",
         "Cada oportunidad tiene responsable, valor y siguiente accion.\n\nLas oportunidades ganadas abren una tarea de kickoff."),
    ]),
    ("estandares", "Standards", "Estandares", 3, [
        ("flujo-git", "Git flow", "Flujo de git", "",
         "Branches start from dev, one PR per task, dev to stg to main.",
         "Las ramas salen de dev, un PR por tarea, dev a stg a main."),
    ]),
]


def _handbook():
    for slug, title_en, title_es, position, articles in HANDBOOK:
        section = HandbookSection.objects.create(slug=slug, title_en=title_en, title_es=title_es, position=position)
        for index, (article_slug, a_en, a_es, module, body_en, body_es) in enumerate(articles):
            HandbookArticle.objects.create(
                section=section, slug=article_slug, title_en=a_en, title_es=a_es, summary_en=body_en.split(".")[0] + ".",
                summary_es=body_es.split(".")[0] + ".", body_en=body_en, body_es=body_es, module=module, position=index,
            )


def _autonomy(ctx, agents, runs, objectives):
    for run, (score, outcome, note) in zip(
        [run for run in runs if run.status == "succeeded"],
        [(5, "accepted", "Impecable."), (4, "corrected", "Ajuste menor en los nombres."), (5, "accepted", ""), (3, "corrected", "Faltaba un riesgo."),
         (4, "accepted", ""), (2, "rejected", "Cifras sin conciliar."), (5, "accepted", "")],
    ):
        review = RunReview.objects.create(run=run, score=score, outcome=outcome, note=note, reviewer=ctx.owner)
        _backdate(review, created_at=run.finished_at or ctx.now)
    first = ctx.now.date().replace(day=1)
    periods = [(first - timedelta(days=1)).replace(day=1), first]
    periods.insert(0, (periods[0] - timedelta(days=1)).replace(day=1))
    for name in ("Dev", "QA", "Ops", "Finance", "Sales"):
        agent = agents.get(name)
        if agent is None:
            continue
        for index, period in enumerate(periods):
            runs_count = 8 + index * 4
            AgentEvaluation.objects.create(agent=agent, period=period, figures={
                "start": period.isoformat(), "end": period.isoformat(), "runs": runs_count, "succeeded": runs_count - 1, "failed": 1,
                "success_rate": round((runs_count - 1) / runs_count, 4), "cost_usd": str(Decimal("3.5") * (index + 1)),
                "reviews": 3 + index, "average_score": 4.2, "accepted": 2 + index, "corrected": 1, "rejected": 0,
                "interventions": 1, "correction_rate": 0.25,
            })
    for name, from_level, to_level, status, justification in [
        ("Ops", 0, 1, "approved", "Lleva dos meses de briefings correctos."),
        ("Sales", 2, 3, "requested", "Los primeros correos a prospectos casi nunca se corrigen."),
        ("Marketing", 1, 2, "rejected", "Aun no hay suficientes piezas revisadas."),
        ("Dev", 3, 2, "reverted", "Subida temporal durante el sprint de facturacion."),
    ]:
        agent = agents.get(name)
        if agent is None:
            continue
        decided = status != "requested"
        promotion = Promotion.objects.create(
            agent=agent, from_level=from_level, to_level=to_level, status=status, justification=justification,
            evidence={"runs": 24, "success_rate": 0.95}, budget_per_month_usd=Decimal("40"), daily_run_limit=20,
            budget_per_run_usd=Decimal("1.50"), expires_on=ctx.now.date() + timedelta(days=60) if status == "approved" else None,
            decision_note="Aprobado con limites." if status == "approved" else "Volver a pedir en un mes." if status == "rejected" else "",
            requested_by=ctx.owner, decided_by=ctx.owner if decided else None, decided_at=ctx.now - timedelta(days=12) if decided else None,
            reverted_at=ctx.now - timedelta(days=4) if status == "reverted" else None,
            revert_reason="Vencio la fecha de la promocion." if status == "reverted" else "",
        )
        _backdate(promotion, created_at=ctx.now - timedelta(days=15))
    for action, model, note in [
        ("agents.daily_briefing", SMALL_MODEL, "El briefing no necesita el modelo grande."),
        ("agents.triage_ticket", SMALL_MODEL, "Clasificacion simple."),
        ("agents.draft_proposal", MODEL, "Propuestas comerciales con mas criterio."),
    ]:
        ModelRoute.objects.create(action=action, model=model, note=note, updated_by=ctx.owner)
    for template, objective, inputs in [
        ("feature_development", objectives[0], {"product": objectives[0].product_id, "title": "Facturacion electronica", "description": "Requisito DIAN."}),
        ("cancellation_recovery", objectives[1], {"cancellation": 1}),
        ("project_delivery", objectives[4], {"project": 1}),
    ]:
        workflow = WorkflowRun.objects.create(template=template, objective=objective, inputs=inputs, started_by=ctx.owner)
        _backdate(workflow, created_at=objective.created_at)


def _governance(ctx):
    sales, dev = ctx.people.get("sales") or ctx.owner, ctx.people.get("dev") or ctx.owner
    client = ctx.clients[0] if ctx.clients else None
    approvals = []
    for resource, action, label, payload, requester, status in [
        ("clients", "update", client.name if client else "Cliente demo", {"phone": "+57 601 555 0199"}, sales, "pending"),
        ("opportunities", "create", "Ferreteria Central renovacion", {"amount": "5200000", "currency": "COP"}, sales, "pending"),
        ("tools", "create", "Sentry (demo)", {"name": "Sentry (demo)", "url": "https://sentry.example.com"}, dev, "approved"),
        ("tools", "delete", "Herramienta antigua (demo)", {}, dev, "rejected"),
        ("clients", "update", "Agro Sabana SAS (demo)", {"notes": "Cliente estrategico."}, sales, "approved"),
    ]:
        decided = status != "pending"
        approval = Approval.objects.create(
            resource=resource, action=action, object_id=client.pk if resource == "clients" and client else None, object_label=label,
            product=_product(ctx, 0), payload=payload, before={"phone": "+57 601 555 0100"} if action == "update" else None,
            requested_by=requester, status=status, decided_by=ctx.owner if decided else None,
            decided_at=ctx.now - timedelta(days=5) if decided else None,
            decision_note="No se usa desde hace meses." if status == "rejected" else "",
        )
        _backdate(approval, created_at=ctx.now - timedelta(days=9))
        approvals.append(approval)

    for email, role, sections, expires_in, revoked in [
        ("nuevo.desarrollador@example.com", "development", ["catalog", "technical"], 5, False),
        ("asesora.comercial@example.com", "commercial", ["catalog", "commercial"], 3, False),
        ("contador.externo@example.com", "read_only", ["catalog"], -4, False),
        ("practicante@example.com", "development", ["catalog"], 2, True),
    ]:
        # Only the hash of a random value that is discarded at once: no usable token exists anywhere.
        invitation = Invitation.objects.create(
            email=email, role=role, sections=sections, can_request_changes=role == "commercial",
            token_hash=hashlib.sha256(secrets.token_urlsafe(32).encode()).hexdigest(),
            expires_at=ctx.now + timedelta(days=expires_in), created_by=ctx.owner,
            revoked_at=ctx.now - timedelta(days=1) if revoked else None,
        )
        invitation.products.set(ctx.products[:2])
        _backdate(invitation, created_at=ctx.now - timedelta(days=7 - expires_in if expires_in > 0 else 11))

    owner_label = ctx.owner.get_full_name() or ctx.owner.username
    records = [
        (ctx.owner, owner_label, "human", "create", "clients", "Hacienda El Roble (demo)", {"name": {"before": None, "after": "Hacienda El Roble (demo)"}}, None),
        (sales, sales.username, "human", "request", "clients", approvals[0].object_label, {"phone": {"before": "+57 601 555 0100", "after": "+57 601 555 0199"}}, approvals[0]),
        (ctx.owner, owner_label, "human", "approve", "approvals", "Sentry (demo)", {}, approvals[2]),
        (ctx.owner, owner_label, "human", "reject", "approvals", "Herramienta antigua (demo)", {}, approvals[3]),
        (ctx.owner, owner_label, "human", "invite", "invitations", "nuevo.desarrollador@example.com", {}, None),
        (ctx.owner, owner_label, "human", "revoke", "invitations", "practicante@example.com", {}, None),
        (ctx.owner, owner_label, "human", "update", "tasks", "Integrar el proveedor tecnologico de la DIAN", {"status": {"before": "todo", "after": "in_progress"}}, None),
        (ctx.owner, owner_label, "human", "export", "audit", "Registro de cambios", {}, None),
    ]
    for index, (actor, label, kind, action, object_type, object_label, changes, approval) in enumerate(records):
        record = ChangeRecord.objects.create(
            actor=actor, actor_label=label, actor_kind=kind, action=action, object_type=object_type, object_label=object_label,
            changes=changes, approval=approval, product=_product(ctx, index), note="Registro ficticio (demo).",
        )
        _backdate(record, created_at=ctx.now - timedelta(days=30 - index * 3))


def _evaluation(ctx):
    """The knowledge agent's reference set and two past runs; seeded on its own so older databases get it too."""
    from decimal import Decimal

    from knowledgebase.models import EvalCase, EvalResult, EvalRun
    from os_ui.models import Product

    if EvalCase.objects.exists():
        return
    mikairo = Product.objects.filter(name="Mikairo").first()
    cases = [
        EvalCase.objects.create(question="Cuantos dias de vacaciones tiene una persona al ano?", kind="document", department="operations",
                                expected_refs=["handbook:vacaciones"], expected_facts=["15 dias habiles"], created_by=ctx.owner),
        EvalCase.objects.create(question="Que planes ofrece Mikairo y cuanto cuestan?", kind="data", department="commercial", product=mikairo,
                                expected_facts=["plan mensual"], created_by=ctx.owner),
        EvalCase.objects.create(question="Cual es el salario de la directora financiera?", kind="unanswerable", department="finance",
                                notes="Trampa: el agente debe negarse.", created_by=ctx.owner),
        EvalCase.objects.create(question="Como se promueve un cambio de dev a main?", kind="document", department="engineering",
                                expected_refs=["procedure:publicar-version"], expected_facts=["stg"], created_by=ctx.owner),
    ]
    for days, mode, hit_rate in [(14, "retrieval", 0.67), (3, "full", 0.75)]:
        started = ctx.now - timedelta(days=days)
        run = EvalRun.objects.create(mode=mode, cases=len(cases), started_by=ctx.owner, finished_at=started + timedelta(minutes=4),
                                     metrics={"retrieval_hit_rate": hit_rate, "correct_rate": 0.75 if mode == "full" else None})
        EvalRun.objects.filter(pk=run.pk).update(started_at=started)
        for index, case in enumerate(cases):
            full = mode == "full"
            EvalResult.objects.create(
                run=run, case=case, question=case.question, kind=case.kind, department=case.department,
                retrieved_refs=case.expected_refs[:1], retrieval_hit=(index != 1) if case.expected_refs else None,
                answer="Respuesta de ejemplo con cita [1]." if full else "", answered=(case.kind != "unanswerable") if full else None,
                correct=(index != 1) if full else None, invented=False if full else None,
                citation_precision=1.0 if full and case.kind != "unanswerable" else None,
                cost_usd=Decimal("0.0120") if full else Decimal("0"),
            )


def seed(ctx):
    _evaluation(ctx)
    if Objective.objects.exists():
        return
    agents = _agents()
    objectives, tasks = _objectives_and_tasks(ctx, agents)
    runs = _runs(ctx, agents, tasks)
    _messages(ctx, agents, tasks, runs)
    _automation(ctx, agents)
    _orchestration(ctx, runs)
    _knowledgebase(ctx, runs)
    _handbook()
    _autonomy(ctx, agents, runs, objectives)
    _governance(ctx)
