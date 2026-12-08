"""GitHub hub, infrastructure, engineering history, security and design system.

Every row is fictitious and written straight through the ORM: no GitHub call, no probe, no queued job.
Repositories carry a lumina-w/ display name but every URL points to https://github.com/example/.
Credentials only name where a secret would live (env:NAME); none holds a value.
"""
from datetime import timedelta
from decimal import Decimal

from hub.models import Dependency, Integration, IntegrationActivity, Issue, PullRequest, Repository, SecurityAlert
from infra.models import (
    Alert,
    ChecklistItem,
    Credential,
    DeployRequest,
    DeployWorkflow,
    DesignSystem,
    Incident,
    IncidentEvent,
    ObservabilityLink,
    Resource,
    ResourceCheck,
    RestoreDrill,
    Subscription,
)
from engineering.models import ArchitectureProposal, Deployment, Release, StandardsResult, StandardsRule, TechDebt, TestSnapshot
from security.models import (
    AccessReview,
    AccessReviewItem,
    DependencyRule,
    LegalNotice,
    PersonalDataRecord,
    SecretRotation,
    SecurityAudit,
    SecurityPolicy,
    Vulnerability,
)
from design.models import BrandAsset, DesignRelease, DesignReview, TokenChange

GITHUB = "https://github.com/example"

# (repository, product name, ci status, latest release)
REPOSITORIES = [
    ("terracore-back", "TerraCore", "success", "v2.8.1"),
    ("terracore-front", "TerraCore", "failure", "v2.8.0"),
    ("okroot-back", "OKroot", "success", "v1.4.2"),
    ("okroot-front", "OKroot", "pending", "v1.4.0"),
    ("mikairo-back", "Mikairo", "success", "v0.9.3"),
    ("mikairo-front", "Mikairo", "success", "v0.9.1"),
    ("luminaw-os-back", "Lúmina W", "success", "v3.2.0"),
    ("luminaw-os-front", "Lúmina W", "failure", "v3.1.4"),
    ("luminaw-page", "Lúmina W", "success", "v1.12.0"),
    ("w-ui", None, "success", "v0.6.0"),
]


def _products(ctx):
    by_name = {product.name: product for product in ctx.products}
    return lambda name: by_name.get(name) if name else None


def _person(ctx, key):
    return ctx.people.get(key) or ctx.owner


def _hub(ctx, product):
    now = ctx.now
    integrations = {}
    for name, kind, health, detail, limit, unit, used in [
        ("GitHub (demo)", "github", "ok", "App instalada en 10 repositorios.", None, "", Decimal("0")),
        ("Vercel (demo)", "vercel", "degraded", "Latencia alta al listar despliegues.", Decimal("100"), "builds", Decimal("82")),
        ("Cloudflare (demo)", "cloudflare", "ok", "", None, "", Decimal("0")),
        ("Hostinger (demo)", "hostinger", "ok", "VPS compartido en linea.", None, "", Decimal("0")),
        ("Anthropic (demo)", "anthropic", "ok", "", Decimal("300"), "USD", Decimal("187.40")),
        ("Correo transaccional (demo)", "email", "unconfigured", "Falta la referencia de la credencial.", Decimal("3000"), "emails", Decimal("410")),
    ]:
        integration, _ = Integration.objects.get_or_create(
            name=name,
            defaults={
                "kind": kind, "health": health, "health_detail": detail, "last_checked_at": now - timedelta(minutes=12),
                "consumption_limit": limit, "consumption_unit": unit, "consumption_used": used, "consumption_updated_at": now - timedelta(hours=3),
                "credential_ref": "" if health == "unconfigured" else f"env:{kind.upper()}_DEMO_REF", "scopes": ["read"],
                "rate_limit_remaining": 4800 if kind == "github" else None,
            },
        )
        integrations[kind] = integration
        for action, ok, text in [("health_check", True, "Revision periodica"), ("sync", health != "degraded", "Sincronizacion de datos")]:
            IntegrationActivity.objects.create(integration=integration, action=action, ok=ok, detail=f"{text} (demo).")

    repos = {}
    for index, (name, product_name, ci, release) in enumerate(REPOSITORIES):
        repos[name] = Repository.objects.create(
            full_name=f"lumina-w/{name}", html_url=f"{GITHUB}/{name}", default_branch="dev" if name != "w-ui" else "main",
            product=product(product_name), ci_status=ci, ci_branch="dev", latest_release=release,
            latest_release_at=now - timedelta(days=3 + index * 9), synced_at=now - timedelta(minutes=15),
        )

    # (repo, number, title, author, base, head, review, merge, checks, reviewers, labels, auto_merge, draft, age days)
    prs = [
        ("terracore-back", 412, "feat(billing): add annual plan proration", "camila-demo", "dev", "feature/annual-proration", "REVIEW_REQUIRED", "BLOCKED", "SUCCESS", ["owner-demo"], ["feature"], False, False, 1),
        ("terracore-back", 415, "chore(release): promote dev to stg", "lumina-w-automerge[bot]", "stg", "dev", "APPROVED", "CLEAN", "SUCCESS", [], [], False, False, 0),
        ("terracore-front", 233, "fix(ui): broken parcel map on Safari", "luminaw-agents[bot]", "dev", "fix/parcel-map-safari", "", "CLEAN", "FAILURE", [], ["bug"], False, False, 2),
        ("okroot-back", 98, "chore(deps): bump django to 5.2.9", "renovate[bot]", "dev", "renovate/django-5.x", "", "CLEAN", "SUCCESS", [], ["dependencies"], False, False, 4),
        ("okroot-front", 77, "feat(ui): onboarding checklist", "mateo-demo", "dev", "feature/onboarding-checklist", "CHANGES_REQUESTED", "BEHIND", "PENDING", [], ["feature"], False, False, 6),
        ("mikairo-back", 54, "feat(api): booking reminders by WhatsApp", "camila-demo", "dev", "feature/booking-reminders", "", "DIRTY", "SUCCESS", [], [], False, False, 3),
        ("mikairo-front", 41, "WIP: new calendar view", "mateo-demo", "dev", "feature/calendar-view", "", "", "PENDING", [], [], False, True, 9),
        ("luminaw-os-back", 128, "chore(release): promote stg to main", "wavival-demo", "main", "stg", "APPROVED", "CLEAN", "SUCCESS", [], [], False, False, 1),
        ("luminaw-os-back", 131, "feat(api): attention inbox snooze", "luminaw-agents[bot]", "dev", "feature/attention-snooze", "APPROVED", "CLEAN", "SUCCESS", [], [], True, False, 0),
        ("luminaw-os-front", 88, "fix(ui): office floor overlaps on mobile", "luminaw-agents[bot]", "dev", "fix/office-floor-mobile", "REVIEW_REQUIRED", "BLOCKED", "ERROR", ["owner-demo"], ["bug"], False, False, 1),
        ("luminaw-page", 19, "docs(seo): refresh product meta descriptions", "valeria-demo", "dev", "docs/meta-descriptions", "APPROVED", "CLEAN", "SUCCESS", [], [], False, False, 12),
        ("w-ui", 36, "chore(deps): bump tailwindcss to 4.1.18", "renovate[bot]", "main", "renovate/tailwindcss-4.x", "", "CLEAN", "SUCCESS", [], ["dependencies"], True, False, 2),
    ]
    for repo, number, title, author, base, head, review, merge, checks, reviewers, labels, auto, draft, age in prs:
        repository = repos[repo]
        PullRequest.objects.create(
            repository=repository, number=number, title=title, author=author, url=f"{repository.html_url}/pull/{number}", draft=draft,
            base=base, head=head, review_decision=review, merge_state=merge, checks_state=checks, requested_reviewers=reviewers,
            labels=labels, auto_merge=auto, opened_at=now - timedelta(days=age + 1), updated_at=now - timedelta(days=age, hours=2),
        )

    issues = [
        ("terracore-back", 401, "Facturas duplicadas al reintentar el webhook de pagos", ["bug", "priority:critical"], ["camila-demo"], 1),
        ("terracore-front", 230, "Exportar reporte de cosecha a Excel", ["feature"], [], 15),
        ("okroot-back", 95, "Revisar permisos del endpoint de auditoria", ["security", "priority:high"], ["camila-demo"], 3),
        ("okroot-front", 74, "Texto cortado en el menu en ingles", ["bug"], [], 8),
        ("mikairo-back", 50, "Reservas sin zona horaria del negocio", ["bug", "priority:high"], ["camila-demo"], 2),
        ("mikairo-front", 39, "Mejorar contraste del boton principal", ["design"], ["mateo-demo"], 20),
        ("luminaw-os-back", 125, "Indice de conocimiento tarda mas de 5 minutos", ["priority:medium"], [], 6),
        ("luminaw-os-front", 85, "Modo oscuro en la bandeja de atencion", ["feature", "priority:low"], [], 30),
    ]
    for repo, number, title, labels, assignees, age in issues:
        repository = repos[repo]
        Issue.objects.create(
            repository=repository, number=number, title=title, author="owner-demo", url=f"{repository.html_url}/issues/{number}",
            labels=labels, assignees=assignees, opened_at=now - timedelta(days=age), updated_at=now - timedelta(days=max(age - 1, 0)),
        )

    alerts = [
        ("terracore-back", "dependabot", 31, "critical", "pyjwt: algorithm confusion in key verification", 2),
        ("terracore-front", "dependabot", 18, "high", "vite: dev server file read outside root", 12),
        ("okroot-back", "code_scanning", 7, "high", "SQL built from user input in report filter", 20),
        ("mikairo-front", "dependabot", 9, "medium", "postcss: line return parsing issue", 40),
        ("luminaw-os-back", "secret_scanning", 2, "low", "Test key pattern in an old fixture (revoked)", 75),
        ("luminaw-page", "dependabot", 5, "high", "next: cache poisoning in image optimizer", 50),
    ]
    hub_alerts = []
    for repo, kind, number, severity, summary, age in alerts:
        repository = repos[repo]
        hub_alerts.append(SecurityAlert.objects.create(
            repository=repository, kind=kind, number=number, severity=severity, summary=summary,
            url=f"{repository.html_url}/security/{kind}/{number}", opened_at=now - timedelta(days=age),
        ))

    for repo in ("terracore-front", "okroot-front", "mikairo-front", "luminaw-os-front", "luminaw-page"):
        for name, version, dev in [
            ("react", "^19.1.0", False), ("@lumina-w/w-ui", "^0.5.2" if repo != "luminaw-os-front" else "^0.6.0", False),
            ("vite", "^7.1.3", True), ("tailwindcss", "^4.1.12", True), ("@lumina-w/dev-standards", "^1.10.0", True),
        ]:
            Dependency.objects.create(repository=repos[repo], name=name, version=version, dev=dev)
    Dependency.objects.create(repository=repos["luminaw-page"], name="moment", version="^2.29.4", dev=False)

    for repository in repos.values():
        repository.open_pr_count = repository.pull_requests.count()
        repository.open_issue_count = repository.issues.count()
        repository.save(update_fields=["open_pr_count", "open_issue_count"])
    return repos, hub_alerts


def _infra(ctx, product, repos):
    now, today = ctx.now, ctx.now.date()
    resources = {}
    # (key, product, environment, kind, provider, name, url, status, ms, extra)
    specs = [
        ("vps", None, "shared", "server", "hostinger", "VPS compartido (demo)", "", "up", None, {"identifier": "vm-demo-001"}),
        ("tc-api", "TerraCore", "production", "service", "hostinger", "TerraCore API", "https://api.terracore.example.com/health/", "up", 182, {}),
        ("tc-web", "TerraCore", "production", "deployment", "vercel", "TerraCore app", "https://app.terracore.example.com", "degraded", 1430, {"status_detail": "Respuesta lenta en la ultima hora."}),
        ("tc-db", "TerraCore", "production", "database", "hostinger", "TerraCore PostgreSQL", "", "up", None, {}),
        ("tc-backup", "TerraCore", "production", "backup", "other", "TerraCore backup cifrado (R2)", "", "up", None,
         {"backup_every_hours": 24, "last_backup_at": now - timedelta(hours=7), "restore_drill_every_days": 90}),
        ("tc-domain", "TerraCore", "production", "domain", "cloudflare", "terracore.example.com", "https://terracore.example.com", "up", 95,
         {"domain_expires_at": now + timedelta(days=24), "certificate_expires_at": now + timedelta(days=61)}),
        ("ok-api", "OKroot", "production", "service", "hostinger", "OKroot API", "https://api.okroot.example.com/health/", "up", 210, {}),
        ("ok-stg", "OKroot", "staging", "service", "hostinger", "OKroot API staging", "https://stg-api.okroot.example.com/health/", "down", None,
         {"status_detail": "Connection refused en el puerto 443."}),
        ("mk-api", "Mikairo", "production", "service", "hostinger", "Mikairo API", "https://api.mikairo.example.com/health/", "up", 164, {}),
        ("mk-db", "Mikairo", "production", "database", "hostinger", "Mikairo PostgreSQL", "", "up", None, {}),
        ("mk-backup", "Mikairo", "production", "backup", "other", "Mikairo backup cifrado (R2)", "", "degraded", None,
         {"backup_every_hours": 24, "last_backup_at": now - timedelta(hours=40), "restore_drill_every_days": 90, "status_detail": "Ultimo backup hace mas de 24 horas."}),
        ("os-api", "Lúmina W", "production", "service", "hostinger", "Lumina OS API", "https://api.os.example.com/api/v1/health/", "up", 120, {}),
        ("os-dns", "Lúmina W", "shared", "dns", "cloudflare", "Zona DNS example.com", "", "up", None, {"identifier": "zone-demo-01"}),
        ("os-dev", "Lúmina W", "development", "deployment", "other", "Lumina OS dev (local)", "", "unknown", None, {"monitored": False}),
    ]
    for key, product_name, environment, kind, provider, name, url, status, ms, extra in specs:
        resources[key] = Resource.objects.create(
            product=product(product_name), environment=environment, kind=kind, provider=provider, name=name, url=url,
            status=status, response_ms=ms, checked_at=now - timedelta(minutes=8) if status != "unknown" else None, **extra,
        )

    for key in ("tc-api", "tc-web", "ok-api", "ok-stg", "mk-api", "os-api"):
        resource = resources[key]
        for hour in range(0, 48, 4):
            status = resource.status if hour == 0 else ("down" if key == "ok-stg" and hour < 12 else "up")
            ResourceCheck.objects.create(
                resource=resource, checked_at=now - timedelta(hours=hour), status=status,
                response_ms=None if status == "down" else (resource.response_ms or 150) + hour * 3,
            )

    for key, days, outcome, minutes, notes in [
        ("tc-backup", 35, "passed", 22, "Restauracion completa en base temporal."),
        ("tc-backup", 128, "passed", 31, "Restauracion parcial de tablas de facturacion."),
        ("mk-backup", 110, "failed", 45, "La llave de descifrado no estaba en el gestor; corregido."),
    ]:
        RestoreDrill.objects.create(
            resource=resources[key], performed_at=now - timedelta(days=days), outcome=outcome, duration_minutes=minutes,
            evidence_url=f"{GITHUB}/luminaw-os-back/issues/{days}", notes=notes, performed_by=_person(ctx, "dev"),
        )

    alert_specs = [
        ("downtime:ok-stg", "downtime", "high", "OKroot API staging no responde", "ok-stg", "OKroot", 0, None),
        ("domain:tc-domain", "domain", "medium", "terracore.example.com vence en 24 dias", "tc-domain", "TerraCore", 2, None),
        ("backup:mk-backup", "backup", "high", "Backup de Mikairo atrasado", "mk-backup", "Mikairo", 1, None),
        ("consumption:vercel", "consumption", "medium", "Vercel al 82% de builds del mes", None, None, 3, None),
        ("design:w-ui:okroot-front", "design", "low", "okroot-front usa w-ui 0.5.2 (ultima 0.6.0)", None, "OKroot", 9, None),
        ("deployment:tc-web", "deployment", "critical", "Despliegue de TerraCore app fallo en produccion", "tc-web", "TerraCore", 40, 39),
        ("certificate:os-api", "certificate", "high", "Certificado de Lumina OS por vencer", "os-api", "Lúmina W", 70, 68),
    ]
    for key, kind, severity, title, resource_key, product_name, opened_days, resolved_days in alert_specs:
        Alert.objects.create(
            key=key, kind=kind, severity=severity, title=title, detail="Alerta de demostracion.",
            resource=resources.get(resource_key), product=product(product_name), opened_at=now - timedelta(days=opened_days, hours=2),
            resolved_at=now - timedelta(days=resolved_days) if resolved_days is not None else None,
        )

    checklist_keys = ["branch_protection", "mfa", "backup_verified", "secrets_rotated", "dependency_alerts", "least_privilege"]
    for product_name in ("TerraCore", "OKroot", "Mikairo", "Lúmina W"):
        item = product(product_name)
        if item is None:
            continue
        for index, key in enumerate(checklist_keys):
            status = "fail" if (product_name == "Mikairo" and key == "backup_verified") else ("unknown" if index == 4 and product_name == "OKroot" else "pass")
            ChecklistItem.objects.create(
                product=item, key=key, status=status, checked_by=ctx.owner if status != "unknown" else None,
                checked_at=now - timedelta(days=5 + index) if status != "unknown" else None,
                evidence_url=f"{GITHUB}/luminaw-os-back/blob/dev/docs/security/{key}.md" if status == "pass" else "",
            )

    incidents = [
        dict(product="TerraCore", title="Caida de la API de TerraCore por disco lleno", severity="sev1", status="resolved",
             summary="El volumen de logs lleno el disco del VPS y la API dejo de responder.", start=48, mitigated=47.9, resolved=47.5,
             impact="Todos los clientes de TerraCore sin servicio durante 42 minutos.",
             root_cause="La rotacion de logs no estaba activa en el contenedor nuevo.",
             follow_up="Rotacion de logs en todas las imagenes y alerta de disco al 80%.",
             postmortem_url=f"{GITHUB}/luminaw-os-back/blob/dev/docs/postmortems/terracore-disk.md"),
        dict(product="Mikairo", title="Recordatorios de reservas duplicados", severity="sev3", status="resolved",
             summary="Un reintento del worker envio dos recordatorios a algunos clientes.", start=21, mitigated=20.9, resolved=20,
             impact="37 clientes recibieron el recordatorio dos veces.", root_cause="La tarea no era idempotente.",
             follow_up="Clave de idempotencia por reserva y recordatorio.", postmortem_url=""),
        dict(product="OKroot", title="Staging de OKroot caido", severity="sev2", status="open",
             summary="El contenedor de staging no arranca despues del ultimo despliegue.", start=0.2, mitigated=None, resolved=None,
             impact="", root_cause="", follow_up="", postmortem_url=""),
        dict(product="TerraCore", title="Lentitud en la app de TerraCore", severity="sev3", status="mitigated",
             summary="Tiempos de respuesta por encima de 1 segundo.", start=0.5, mitigated=0.3, resolved=None,
             impact="Usuarios de la app web ven cargas lentas.", root_cause="", follow_up="", postmortem_url=""),
    ]
    for spec in incidents:
        started = now - timedelta(days=spec["start"])
        incident = Incident.objects.create(
            product=product(spec["product"]), title=spec["title"], severity=spec["severity"], status=spec["status"], summary=spec["summary"],
            responsible=_person(ctx, "dev"), impact=spec["impact"], root_cause=spec["root_cause"], follow_up=spec["follow_up"],
            postmortem_url=spec["postmortem_url"], started_at=started,
            mitigated_at=now - timedelta(days=spec["mitigated"]) if spec["mitigated"] is not None else None,
            resolved_at=now - timedelta(days=spec["resolved"]) if spec["resolved"] is not None else None, created_by=ctx.owner,
        )
        events = [("status", "Incidente abierto.", started, ctx.owner), ("note", "Revisando logs y metricas del servicio.", started + timedelta(minutes=6), _person(ctx, "dev"))]
        if incident.mitigated_at:
            events += [("action", "Se aplico la mitigacion y el servicio responde.", incident.mitigated_at, _person(ctx, "dev")), ("status", "Mitigado.", incident.mitigated_at, ctx.owner)]
        if incident.resolved_at:
            events += [("status", "Resuelto.", incident.resolved_at, ctx.owner)]
        for kind, text, at, author in events:
            IncidentEvent.objects.create(incident=incident, kind=kind, text=text, at=at, author=author)

    credentials = []
    for name, location, scope, owner_key, product_name, rotated_days, every in [
        ("GitHub App private key (demo)", "vault:github-app-demo", "Lectura de repositorios y PRs", None, None, 200, 180),
        ("Cloudflare API token (demo)", "env:CLOUDFLARE_API_TOKEN", "DNS y tuneles", None, None, 40, 90),
        ("TerraCore database password (demo)", "vault:terracore-db-demo", "Base de datos de produccion", "dev", "TerraCore", 150, 180),
        ("Mikairo Bird webhook secret (demo)", "env:BIRD_WEBHOOK_SECRET", "Webhook de WhatsApp", "dev", "Mikairo", 20, 365),
        ("R2 backup key (demo)", "vault:r2-backup-demo", "Escritura de backups cifrados", "finance", None, 95, 90),
    ]:
        credentials.append(Credential.objects.create(
            name=name, location=location, scope=scope, owner=_person(ctx, owner_key) if owner_key else ctx.owner, product=product(product_name),
            rotated_at=today - timedelta(days=rotated_days), rotate_every_days=every,
        ))

    for provider, service, product_name, category, amount, currency, period, renewal, active in [
        ("Hostinger", "VPS KVM 4", None, "infrastructure", "24.99", "USD", "monthly", 18, True),
        ("Vercel", "Pro team", "TerraCore", "infrastructure", "20.00", "USD", "monthly", 9, True),
        ("Cloudflare", "R2 storage", None, "infrastructure", "6.40", "USD", "usage", None, True),
        ("Anthropic", "Claude API", "Lúmina W", "ai", "300.00", "USD", "usage", None, True),
        ("GitHub", "Team plan", None, "tools", "48.00", "USD", "monthly", 22, True),
        ("Figma", "Professional", None, "design", "180.00", "USD", "yearly", 140, True),
        ("Registrador de dominios", "terracore.example.com", "TerraCore", "domains", "65000.00", "COP", "yearly", 24, True),
        ("Sentry", "Team (cancelado)", "Mikairo", "observability", "26.00", "USD", "monthly", None, False),
    ]:
        Subscription.objects.create(
            provider=provider, service=service, product=product(product_name), category=category, amount=Decimal(amount), currency=currency,
            period=period, renewal_date=today + timedelta(days=renewal) if renewal else None, active=active, notes="Dato ficticio.",
        )

    for product_name, resource_key, kind, label, url in [
        ("TerraCore", "tc-api", "logs", "Logs de TerraCore API", "https://logs.example.com/terracore-api"),
        ("TerraCore", None, "dashboard", "Panel de TerraCore", "https://grafana.example.com/d/terracore"),
        ("Mikairo", "mk-api", "errors", "Errores de Mikairo", "https://errors.example.com/mikairo"),
        ("OKroot", None, "metrics", "Metricas de OKroot", "https://grafana.example.com/d/okroot"),
        ("Lúmina W", "os-api", "status", "Pagina de estado", "https://status.example.com"),
        ("Lúmina W", None, "traces", "Trazas de Lumina OS", "https://traces.example.com/os"),
    ]:
        ObservabilityLink.objects.create(product=product(product_name), resource=resources.get(resource_key), kind=kind, label=label, url=url)

    workflows = {}
    for repo, name, kind, environment, ref in [
        ("terracore-back", "TerraCore deploy staging", "deploy", "staging", "stg"),
        ("terracore-back", "TerraCore deploy production", "deploy", "production", "main"),
        ("terracore-back", "TerraCore rollback production", "rollback", "production", "main"),
        ("mikairo-back", "Mikairo deploy production", "deploy", "production", "main"),
        ("luminaw-os-back", "Lumina OS deploy staging", "deploy", "staging", "stg"),
    ]:
        workflows[name] = DeployWorkflow.objects.create(
            repository=repos[repo], name=name, workflow_file="rollback.yml" if kind == "rollback" else "cd.yml", kind=kind,
            environment=environment, default_ref=ref, inputs={"environment": environment},
        )
    for name, ref, status, reason, requester, days, error in [
        ("TerraCore deploy production", "v2.8.1", "dispatched", "Version con prorrateo anual.", "dev", 3, ""),
        ("TerraCore deploy production", "v2.8.2", "pending", "Correccion de facturas duplicadas.", "dev", 0, ""),
        ("TerraCore rollback production", "v2.8.0", "rejected", "Rollback preventivo; no hizo falta.", "dev", 12, ""),
        ("Mikairo deploy production", "v0.9.3", "failed", "Recordatorios por WhatsApp.", "dev", 6, "El workflow termino con error en la migracion (demo)."),
        ("Lumina OS deploy staging", "stg", "approved", "Promocion diaria.", "dev", 0, ""),
    ]:
        decided = status in ("approved", "dispatched", "rejected", "failed")
        DeployRequest.objects.create(
            workflow=workflows[name], ref=ref, status=status, reason=reason, requested_by=_person(ctx, requester),
            approved_by=ctx.owner if decided else None, approved_at=now - timedelta(days=days) if decided else None,
            dispatched_at=now - timedelta(days=days) if status in ("dispatched", "failed") else None, error=error,
        )
    return credentials


def _design_systems(ctx):
    now = ctx.now
    systems = {}
    for name, kind, package, repository, latest, days in [
        ("W UI", "design", "@lumina-w/w-ui", "lumina-w/w-ui", "0.6.0", 5),
        ("Dev standards", "standards", "@lumina-w/dev-standards", "lumina-w/engineering-standards", "1.11.2", 2),
    ]:
        systems[package], _ = DesignSystem.objects.get_or_create(
            package=package,
            defaults={"name": name, "kind": kind, "repository": repository, "docs_url": f"{GITHUB}/{repository.split('/')[1]}#readme",
                      "latest_version": latest, "released_at": now - timedelta(days=days), "checked_at": now - timedelta(hours=1)},
        )
    return systems


def _engineering(ctx, product, repos):
    now = ctx.now
    for index, (name, _, _, latest) in enumerate(REPOSITORIES):
        repository = repos[name]
        major, minor, patch = (int(part) for part in latest.lstrip("v").split("."))
        tags = dict.fromkeys([latest, f"v{major}.{max(minor - 1, 0)}.0", f"v{major}.{max(minor - 2, 0)}.0"])
        for step, tag in enumerate(tags):
            Release.objects.create(
                repository=repository, tag=tag, name=f"{name} {tag}", url=f"{repository.html_url}/releases/tag/{tag}",
                prerelease=False, notes="Correcciones y mejoras (dato ficticio).", published_at=now - timedelta(days=3 + index * 9 + step * 40),
            )

    external_id = 9_100_000
    # (repo, environment, status, hours ago)
    for repo, environment, status, hours in [
        ("terracore-back", "production", "success", 72), ("terracore-back", "staging", "success", 20), ("terracore-back", "development", "success", 2),
        ("terracore-front", "production", "failure", 5), ("terracore-front", "staging", "success", 30), ("terracore-front", "development", "in_progress", 1),
        ("okroot-back", "production", "success", 120), ("okroot-back", "staging", "error", 6), ("okroot-back", "development", "success", 4),
        ("mikairo-back", "production", "success", 150), ("mikairo-back", "production", "inactive", 400), ("mikairo-back", "staging", "success", 40),
        ("luminaw-os-back", "production", "success", 26), ("luminaw-os-back", "staging", "success", 8), ("luminaw-os-back", "development", "queued", 0),
        ("luminaw-os-front", "staging", "failure", 9), ("luminaw-page", "production", "success", 200),
    ]:
        external_id += 1
        repository = repos[repo]
        at = now - timedelta(hours=hours)
        Deployment.objects.create(
            repository=repository, external_id=external_id, environment=environment, ref={"production": "main", "staging": "stg"}.get(environment, "dev"),
            sha=f"{external_id:040x}"[-40:], creator="lumina-w-automerge[bot]", status=status,
            url=f"{repository.html_url}/deployments/{environment}", created_at=at, updated_at=at + timedelta(minutes=4),
        )

    for repo in repos:
        repository = repos[repo]
        for day in range(0, 30, 5):
            total = 180 + len(repo) * 7
            failed = 2 if (repository.ci_status == "failure" and day == 0) or (repo == "okroot-front" and day == 10) else 0
            TestSnapshot.objects.create(
                repository=repository, taken_on=(now - timedelta(days=day)).date(), total=total, passed=total - failed, failed=failed,
                failing=["e2e / checkout", "unit / billing"][:failed],
            )

    for product_name, repo, title, impact, effort, status, days in [
        ("TerraCore", "terracore-back", "Migrar tareas periodicas de cron a la cola", "high", "m", "planned", 60),
        ("TerraCore", "terracore-front", "Eliminar componentes duplicados de tablas", "medium", "s", "open", 30),
        ("OKroot", "okroot-back", "Separar el modulo de reportes en servicios", "medium", "l", "open", 90),
        ("Mikairo", "mikairo-back", "Cubrir con pruebas el flujo de reservas", "high", "m", "open", 15),
        ("Lúmina W", "luminaw-os-back", "Retirar plantillas del panel os_ui", "low", "l", "wont_fix", 150),
        ("Lúmina W", "luminaw-page", "Reemplazar moment por date-fns", "low", "s", "resolved", 120),
    ]:
        debt = TechDebt.objects.create(
            product=product(product_name), repository=repos[repo], title=title, description="Deuda tecnica de demostracion.",
            impact=impact, effort=effort, status=status, created_by=_person(ctx, "dev"),
            resolved_at=now - timedelta(days=days - 20) if status == "resolved" else None,
        )
        TechDebt.objects.filter(pk=debt.pk).update(created_at=now - timedelta(days=days))

    rules = [
        StandardsRule.objects.create(name="AGENTS.md present (demo)", kind="file", path="AGENTS.md"),
        StandardsRule.objects.create(name="Shared git flow identical (demo)", kind="same_as", path=".claude/shared-git-flow.md", reference_repository="lumina-w/engineering-standards"),
        StandardsRule.objects.create(name="w-ui on latest release (demo)", kind="package", package="@lumina-w/w-ui",
                                     repositories=[f"lumina-w/{name}" for name in ("terracore-front", "okroot-front", "mikairo-front", "luminaw-os-front", "luminaw-page")]),
        StandardsRule.objects.create(name="dev-standards on latest release (demo)", kind="package", package="@lumina-w/dev-standards"),
    ]
    for repo in repos:
        repository = repos[repo]
        for rule in rules:
            if not rule.applies_to(repository):
                continue
            passed = not ((rule.kind == "package" and repo in ("okroot-front", "mikairo-front")) or (rule.kind == "same_as" and repo == "w-ui"))
            StandardsResult.objects.create(
                repository=repository, rule=rule, passed=passed, checked_at=now - timedelta(hours=10),
                detail="" if passed else ("Version 0.5.2, ultima 0.6.0." if rule.kind == "package" else "Difiere de la referencia."),
            )

    for product_name, title, status, adr, by_agent, days in [
        ("TerraCore", "Cola de trabajos para facturacion", "accepted", 7, True, 80),
        ("Mikairo", "Recordatorios multi canal", "draft", None, True, 6),
        ("Lúmina W", "Busqueda semantica en la base de conocimiento", "requested", None, False, 2),
        ("OKroot", "Multi tenancy por esquema", "rejected", None, True, 45),
    ]:
        decided = status in ("accepted", "rejected")
        proposal = ArchitectureProposal.objects.create(
            product=product(product_name), title=title, request=f"Definir el diseno para: {title.lower()}.",
            context="Contexto de demostracion." if status != "requested" else "", proposal="Propuesta de implementacion (demo)." if status != "requested" else "",
            decision="Se adopta la propuesta." if status == "accepted" else ("Se descarta por costo operativo." if status == "rejected" else ""),
            alternatives=["Mantener lo actual", "Servicio externo"] if status != "requested" else [], consequences="Consecuencias de demostracion." if status != "requested" else "",
            status=status, adr_number=adr, written_by_agent=by_agent, created_by=ctx.owner,
            decided_by=ctx.owner if decided else None, decided_at=now - timedelta(days=days - 3) if decided else None,
        )
        ArchitectureProposal.objects.filter(pk=proposal.pk).update(created_at=now - timedelta(days=days))


def _security(ctx, product, repos, hub_alerts, credentials):
    now, today = ctx.now, ctx.now.date()
    policy = SecurityPolicy.current()

    audits = []
    for kind, product_name, repo, url, status, days, summary in [
        ("sast", "TerraCore", "terracore-back", "", "completed", 40, "2 hallazgos altos, 3 medios."),
        ("dast", "Mikairo", None, "https://app.mikairo.example.com", "completed", 25, "Cabeceras de seguridad incompletas."),
        ("review", "OKroot", "okroot-back", "", "requested", 3, ""),
        ("sast", "Lúmina W", "luminaw-os-back", "", "cancelled", 70, "Reemplazado por la revision mensual."),
    ]:
        audit = SecurityAudit.objects.create(
            kind=kind, product=product(product_name), repository=repos.get(repo), target_url=url, scope="Alcance de demostracion.",
            status=status, summary=summary, issue_url=f"{GITHUB}/{repo or 'mikairo-front'}/issues/{200 + days}",
            report_url=f"https://reports.example.com/{kind}/{days}" if status == "completed" else "", requested_by=ctx.owner,
            completed_at=now - timedelta(days=days - 2) if status == "completed" else None,
        )
        SecurityAudit.objects.filter(pk=audit.pk).update(created_at=now - timedelta(days=days))
        audits.append(audit)

    def vulnerability(**fields):
        opened = fields.pop("opened_at")
        return Vulnerability.objects.create(opened_at=opened, due_on=policy.deadline(fields["severity"], opened), **fields)

    for alert in hub_alerts:
        status = "fixed" if alert.severity == "low" else ("in_progress" if alert.severity == "critical" else "open")
        vulnerability(
            source="github", hub_alert=alert, repository=alert.repository, product=alert.repository.product, title=alert.summary,
            url=alert.url, severity=alert.severity, status=status, owner=_person(ctx, "dev"), opened_at=alert.opened_at,
            closed_at=now - timedelta(days=60) if status == "fixed" else None, resolution="Llave rotada y fixture eliminado." if status == "fixed" else "",
        )
    for audit, title, severity, status, days, resolution in [
        (audits[0], "Token de sesion sin rotacion tras cambio de clave", "high", "fixed", 40, "Sesiones invalidadas al cambiar la clave."),
        (audits[0], "Mensajes de error con trazas en produccion", "medium", "accepted", 40, "Solo visible en el entorno interno; se revisa en 90 dias."),
        (audits[1], "Falta Content-Security-Policy", "medium", "open", 25, ""),
        (audits[1], "Cookie sin SameSite en pagina publica", "low", "false_positive", 25, "La cookie no es de sesion."),
    ]:
        closed = status in ("fixed", "accepted", "false_positive")
        vulnerability(
            source="audit", audit=audit, product=audit.product, repository=audit.repository, title=title, severity=severity, status=status,
            owner=_person(ctx, "dev"), opened_at=now - timedelta(days=days), closed_at=now - timedelta(days=days - 10) if closed else None,
            resolution=resolution,
        )
    vulnerability(
        source="manual", product=product("TerraCore"), title="Exportacion CSV sin limite de filas", detail="Reportado por un cliente (demo).",
        severity="high", status="open", owner=_person(ctx, "dev"), opened_at=now - timedelta(days=45),
    )

    for package, kind, minimum, reason in [
        ("moment", "banned", "", "Sin mantenimiento; usar date-fns."),
        ("request", "banned", "", "Deprecado."),
        ("next", "minimum", "15.5.7", "Corrige cache poisoning."),
        ("@lumina-w/w-ui", "minimum", "0.6.0", "Tokens de accesibilidad."),
    ]:
        DependencyRule.objects.create(package=package, kind=kind, minimum_version=minimum, reason=reason)

    past = AccessReview.objects.create(status="completed", started_by=ctx.owner, completed_at=now - timedelta(days=88))
    AccessReview.objects.filter(pk=past.pk).update(started_at=now - timedelta(days=95))
    current = AccessReview.objects.create(status="open", started_by=ctx.owner)
    integration = Integration.objects.order_by("id").first()
    for review, decisions in [(past, ["keep", "keep", "revoke"]), (current, ["pending", "keep", "pending"])]:
        subjects = [
            ("person", _person(ctx, "sales").pk, _person(ctx, "sales").get_full_name() or "Comercial demo", "os-commercial: catalog, commercial"),
            ("person", _person(ctx, "dev").pk, _person(ctx, "dev").get_full_name() or "Dev demo", "os-development: catalog, technical"),
            ("integration", integration.pk if integration else 1, integration.name if integration else "Integracion demo", "read"),
        ]
        for (subject, subject_id, label, access), decision in zip(subjects, decisions):
            AccessReviewItem.objects.create(
                review=review, subject=subject, subject_id=subject_id, label=label, access=access,
                last_seen_at=now - timedelta(days=2), decision=decision, note="Sin uso en 90 dias." if decision == "revoke" else "",
            )

    for credential, status, days in [(credentials[0], "open", 4), (credentials[4], "open", 1), (credentials[1], "done", 40)]:
        rotation = SecretRotation.objects.create(
            credential=credential, status=status, note="Rotacion programada (demo).", requested_by=ctx.owner,
            completed_by=credential.owner if status == "done" else None, completed_at=now - timedelta(days=days - 1) if status == "done" else None,
        )
        SecretRotation.objects.filter(pk=rotation.pk).update(requested_at=now - timedelta(days=days))

    for product_name, name, subjects, fields, purpose, basis, retention, storage, processors, sensitive, reviewed in [
        ("TerraCore", "Trabajadores de finca", "Empleados de los clientes", "Nombre, documento, labores", "Registrar jornales y pagos.", "contract", 1825, "PostgreSQL TerraCore", "Hostinger", False, 60),
        ("Mikairo", "Clientes de reservas", "Clientes finales de los negocios", "Nombre, telefono, historial de citas", "Agendar y recordar citas.", "consent", 730, "PostgreSQL Mikairo", "Hostinger, Bird", False, 200),
        ("Lúmina W", "Prospectos del sitio", "Visitantes que piden una demo", "Nombre, correo, empresa", "Contacto comercial.", "consent", 365, "PostgreSQL Lumina OS", "Hostinger", False, 30),
        ("OKroot", "Datos de salud ocupacional", "Empleados de los clientes", "Examenes y restricciones medicas", "Cumplimiento de SST.", "legal_obligation", 7300, "PostgreSQL OKroot (cifrado)", "Hostinger", True, 400),
    ]:
        PersonalDataRecord.objects.create(
            product=product(product_name), name=name, data_subjects=subjects, data_fields=fields, purpose=purpose, legal_basis=basis,
            retention_days=retention, storage=storage, processors=processors, sensitive=sensitive, reviewed_on=today - timedelta(days=reviewed),
        )

    for product_name, kind, title, version, published, reviewed, every in [
        ("TerraCore", "privacy", "Politica de privacidad TerraCore", "2.1", 300, 120, 365),
        ("TerraCore", "terms", "Terminos de servicio TerraCore", "1.4", 400, None, 365),
        ("Mikairo", "privacy", "Politica de privacidad Mikairo", "1.0", 160, None, 180),
        ("Lúmina W", "cookies", "Politica de cookies", "1.1", 90, 30, 365),
        ("OKroot", "dpa", "Acuerdo de tratamiento de datos OKroot", "1.0", 500, 380, 365),
    ]:
        LegalNotice.objects.create(
            product=product(product_name), kind=kind, title=title, url=f"https://legal.example.com/{kind}/{version}", version=version,
            published_on=today - timedelta(days=published), reviewed_on=today - timedelta(days=reviewed) if reviewed else None, review_every_days=every,
        )


def _design(ctx, product, systems):
    now = ctx.now
    wui = systems["@lumina-w/w-ui"]
    standards = systems["@lumina-w/dev-standards"]
    releases = {}
    for system, version, days, notes in [
        (wui, "0.4.0", 150, "Primer set de componentes de formulario."),
        (wui, "0.5.0", 90, "Tokens semanticos de color."),
        (wui, "0.5.2", 60, "Correcciones de foco visible."),
        (wui, "0.6.0", 5, "Tokens de accesibilidad y modo oscuro."),
        (standards, "1.10.0", 40, "Reglas de rutas absolutas."),
        (standards, "1.11.2", 2, "Flujo de ramas actualizado."),
    ]:
        releases[(system.package, version)], _ = DesignRelease.objects.get_or_create(
            design_system=system, version=version,
            defaults={"url": f"{GITHUB}/{system.repository.split('/')[1]}/releases/tag/v{version}", "notes": notes, "released_at": now - timedelta(days=days)},
        )
    for version, token, kind, before, after, breaking in [
        ("0.5.0", "--color-primary", "changed", "#2B59C3", "#2346A0", False),
        ("0.5.0", "--color-surface-muted", "added", "", "#F4F5F7", False),
        ("0.5.2", "--focus-ring", "changed", "2px solid", "3px solid", False),
        ("0.6.0", "--color-text-subtle", "changed", "#8A8F98", "#6B7079", False),
        ("0.6.0", "--shadow-xl", "removed", "0 20px 40px rgba(0,0,0,.2)", "", True),
        ("0.6.0", "--color-surface-dark", "added", "", "#14161A", False),
    ]:
        TokenChange.objects.create(
            design_system=wui, release=releases[(wui.package, version)], token=token, kind=kind, before=before, after=after,
            note="Cambio de demostracion.", breaking=breaking,
        )

    for product_name, kind, title, status, days, findings, requirements in [
        ("TerraCore", "ui", "Revision de la pantalla de cosechas", "approved", 30,
         [{"severity": "medium", "title": "Tabla densa", "detail": "Demasiadas columnas en movil.", "guideline": "w-ui/tables"}], []),
        ("Mikairo", "accessibility", "Accesibilidad del flujo de reserva", "draft", 4,
         [{"severity": "high", "title": "Contraste insuficiente", "detail": "Boton principal 3.1:1.", "guideline": "WCAG 1.4.3"}], []),
        ("OKroot", "requirements", "Checklist de onboarding", "requested", 1, [], []),
        ("Lúmina W", "requirements", "Bandeja de atencion en movil", "approved", 50, [],
         [{"title": "Agrupar por area", "detail": "Secciones plegables.", "acceptance_criteria": ["Se ve sin scroll horizontal"]}]),
    ]:
        approved = status == "approved"
        review = DesignReview.objects.create(
            product=product(product_name), kind=kind, title=title, request=f"Revisar: {title.lower()}.",
            url=f"https://app.{(product_name or 'os').lower().replace('ú', 'u').replace(' ', '')}.example.com", status=status,
            summary="Resumen de demostracion." if status != "requested" else "", findings=findings, requirements=requirements,
            written_by_agent=status != "requested", created_by=ctx.owner, approved_by=ctx.owner if approved else None,
            approved_at=now - timedelta(days=days - 2) if approved else None,
        )
        DesignReview.objects.filter(pk=review.pk).update(created_at=now - timedelta(days=days))

    for product_name, kind, name, url, version in [
        (None, "logo", "Logo Lumina W", "https://assets.example.com/brand/luminaw-logo.svg", "2.0"),
        (None, "palette", "Paleta corporativa", "https://assets.example.com/brand/palette.pdf", "2.0"),
        (None, "typography", "Tipografias", "https://assets.example.com/brand/typography.pdf", "1.0"),
        (None, "guideline", "Manual de marca", "https://assets.example.com/brand/guidelines.pdf", "2.1"),
        ("TerraCore", "logo", "Logo TerraCore", "https://assets.example.com/terracore/logo.svg", "1.3"),
        ("TerraCore", "icon", "Icono de app TerraCore", "https://assets.example.com/terracore/icon.png", "1.3"),
        ("Mikairo", "logo", "Logo Mi Kairo", "https://assets.example.com/mikairo/logo.svg", "1.0"),
        ("OKroot", "template", "Plantilla de propuesta OKroot", "https://assets.example.com/okroot/proposal.pptx", "1.0"),
    ]:
        BrandAsset.objects.create(product=product(product_name), kind=kind, name=name, url=url, version=version, notes="Recurso de demostracion.")


def seed(ctx):
    if Repository.objects.exists():
        return
    product = _products(ctx)
    repos, hub_alerts = _hub(ctx, product)
    credentials = _infra(ctx, product, repos)
    systems = _design_systems(ctx)
    _engineering(ctx, product, repos)
    _security(ctx, product, repos, hub_alerts, credentials)
    _design(ctx, product, systems)
