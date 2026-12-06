import type { GroupKey, ModuleKey } from '../navigation';

export interface ModuleCopy {
  label: string;
  /** Tab label and, for tabs without a backend yet, what the tab will show. */
  tabs?: Record<string, { label: string; description?: string }>;
  /** What a planned module will cover. */
  description?: string;
}

export interface ShellCopy {
  groups: Record<GroupKey, string>;
  tabsLabel: string;
  pendingTitle: string;
  stage: string;
  plannedTitle: string;
  phase: string;
  plannedBadge: string;
  /** Tooltip of a planned sidebar item; `{phase}` is replaced by its roadmap phase. */
  plannedReason: string;
  modules: Record<ModuleKey, ModuleCopy>;
  search: {
    label: string;
    placeholder: string;
    results: string;
    /** `{query}` is replaced by what the person typed. */
    empty: string;
    emptyHint: string;
    module: string;
    section: string;
    account: string;
  };
}

export const moduleCopy: Record<'en' | 'es', ShellCopy> = {
  en: {
    groups: {
      direction: 'Direction',
      technology: 'Technology',
      business: 'Business',
      operations: 'Operations',
      administration: 'Administration',
    },
    tabsLabel: 'Module sections',
    pendingTitle: 'Not connected yet',
    stage: 'Stage',
    plannedTitle: 'Planned module',
    phase: 'Phase',
    plannedBadge: 'Planned',
    plannedReason: 'Arrives in Phase {phase}',
    search: {
      label: 'Search the OS',
      placeholder: 'Go to a module or section',
      results: 'Results',
      empty: 'Nothing matches "{query}"',
      emptyHint: 'No module or section you can open has that name.',
      module: 'Module',
      section: 'Section',
      account: 'Account',
    },
    modules: {
      dashboard: { label: 'Executive dashboard' },
      office: {
        label: 'Virtual office',
        tabs: {
          floor: {
            label: 'Floor',
            description:
              'Every agent at its desk, moving while it works. Click one to talk to it; its messages arrive in real time.',
          },
          attention: {
            label: 'Attention',
            description:
              'What waits on you: pull requests to approve or merge, failing checks and deploys, priority issues, security alerts, approvals, incidents and your tasks.',
          },
          live: {
            label: 'Live',
            description:
              'Active agents, tasks in progress, completed today, pending approvals and the live activity feed.',
          },
          departments: {
            label: 'Departments',
            description: 'Each department with its agents, people, tasks in progress and activity.',
          },
          runs: {
            label: 'Runs',
            description:
              'Every agent and automation run with model, tokens, cost, duration, logs and evidence. Intervene, cancel, approve or reject from here.',
          },
          executive: {
            label: 'Executive',
            description:
              'KPIs against their targets, money, product health, open alerts and pending decisions.',
          },
          kpis: { label: 'KPIs' },
          decisions: { label: 'Decisions' },
        },
      },
      objectives: {
        label: 'Objectives',
        tabs: {
          all: {
            label: 'Objectives',
            description:
              'Objectives by status (draft, plan proposed, approved, running, done), each with its plan, tasks, runs and activity.',
          },
          workflows: {
            label: 'Workflows',
            description:
              'Feature development, cancellation and project delivery across departments, coordinated by the orchestrator.',
          },
        },
      },
      tasks: {
        label: 'Tasks',
        tabs: {
          mine: {
            label: 'My tasks',
            description: 'Tasks assigned to you, with dependencies, due date and evidence.',
          },
          all: {
            label: 'All',
            description: 'Every task as a list or a board by status, for people and agents.',
          },
          scheduled: {
            label: 'Scheduled',
            description: 'Recurring tasks with their next run and history.',
          },
        },
      },
      approvals: {
        label: 'Approvals',
        tabs: {
          pending: {
            label: 'Pending',
            description:
              'Requests from people and agents with context and a before and after diff, to approve or reject with a comment.',
          },
          mine: { label: 'My requests', description: 'Changes you requested and their status.' },
          history: {
            label: 'History',
            description: 'Every decision taken, with its author and comment.',
          },
        },
      },
      products: {
        label: 'Products',
        tabs: {
          products: { label: 'Products' },
          services: { label: 'Services' },
          publicCatalog: { label: 'Public catalog' },
          intelligence: {
            label: 'Product intelligence',
            description:
              'Users, accounts, feature adoption, retention, versions and the activity trend per product.',
          },
          roadmap: { label: 'Roadmap' },
        },
      },
      engineering: {
        label: 'Engineering',
        tabs: {
          repositories: {
            label: 'Repositories',
            description:
              'Each repository with its product, open pull requests, CI on dev, latest release and dev-standards version.',
          },
          pullRequests: {
            label: 'Pull requests',
            description: 'Open pull requests across repositories, by a person or by an agent.',
          },
          ci: { label: 'CI', description: 'Failed workflow runs per repository.' },
          history: {
            label: 'History',
            description:
              'Releases, deployments per environment, test trend, standards and open debt per repository.',
          },
          releases: { label: 'Releases' },
          deployments: { label: 'Deployments' },
          debt: { label: 'Technical debt' },
          standards: {
            label: 'Standards conformance',
            description: 'dev-standards rules checked per repository, with drift alerts.',
          },
          architecture: {
            label: 'Architecture',
            description: 'Implementation proposals and ADRs drafted by the architecture agent.',
          },
        },
      },
      design: {
        label: 'Design',
        tabs: {
          systems: {
            label: 'Design systems',
            description: 'w-ui and kairo-ui with their current version and releases.',
          },
          adoption: {
            label: 'Adoption',
            description:
              'Which design system version each repository consumes, with an alert when a product falls behind.',
          },
          standards: {
            label: 'Standards',
            description: 'The engineering and design standards from dev-standards.',
          },
          catalog: {
            label: 'Versions',
            description: 'Releases of each design system and the repositories that consume it.',
          },
          tokens: { label: 'Token changes' },
          reviews: {
            label: 'UI reviews',
            description:
              'UI and accessibility reviews and feature requirements by the design agent.',
          },
          assets: { label: 'Visual identity' },
        },
      },
      infrastructure: {
        label: 'Infrastructure',
        tabs: {
          inventory: {
            label: 'Inventory',
            description:
              'Per product and environment: provider, service, domain, DNS, database and backups.',
          },
          status: {
            label: 'Status',
            description: 'Live status from Vercel, Cloudflare and the VPS, plus uptime checks.',
          },
          domains: {
            label: 'Domains and certificates',
            description: 'Domain and certificate expiry dates.',
          },
          alerts: { label: 'Alerts', description: 'Open infrastructure alerts and their tasks.' },
          availability: { label: 'Availability' },
          backups: { label: 'Backups and drills' },
          observability: { label: 'Observability' },
          deploys: {
            label: 'Deploys',
            description:
              'Deploys and rollbacks through approved workflows; production needs the owner.',
          },
        },
      },
      security: {
        label: 'Security',
        tabs: {
          alerts: {
            label: 'Alerts',
            description:
              'Dependabot, CodeQL and secret scanning alerts per repository and severity.',
          },
          checklist: {
            label: 'Checklist',
            description:
              'Minimum controls per product: branch protection, MFA, verified backup and secret rotation dates.',
          },
          incidents: { label: 'Incidents', description: 'Incident register.' },
          credentials: {
            label: 'Credentials',
            description:
              'Credential references with owner, scope and rotation date; never the values.',
          },
          overview: {
            label: 'Overview',
            description: 'Open vulnerabilities, deadlines, audits and the deadlines policy.',
          },
          vulnerabilities: { label: 'Vulnerabilities' },
          audits: { label: 'AppSec audits' },
          dependencies: { label: 'Dependency policy' },
          access: { label: 'Access reviews' },
          rotations: { label: 'Secret rotation' },
          privacy: {
            label: 'Privacy and compliance',
            description: 'Personal data inventory, retention and legal notices.',
          },
        },
      },
      crm: {
        label: 'CRM',
        tabs: {
          companies: { label: 'Companies' },
          leads: { label: 'Leads' },
          contacts: {
            label: 'Contacts',
            description: 'People at each company, separate from the company record.',
          },
        },
      },
      sales: {
        label: 'Sales',
        tabs: {
          opportunities: { label: 'Opportunities' },
          pipeline: {
            label: 'Pipeline',
            description:
              'Opportunities by stage with amount, currency, owner and expected close date.',
          },
          tasks: {
            label: 'My commercial tasks',
            description: 'Commercial tasks assigned to you within your products.',
          },
          overview: {
            label: 'Overview',
            description: 'Pipeline value, win rate, proposals, contracts and upcoming renewals.',
          },
          proposals: {
            label: 'Proposals',
            description: 'Versioned proposals that the owner approves before anyone sends them.',
          },
          templates: { label: 'Proposal templates' },
          contracts: {
            label: 'Contracts',
            description: 'Contracts with value, billing period and renewal window.',
          },
          demos: { label: 'Demos' },
        },
      },
      finance: {
        label: 'Finance',
        tabs: {
          summary: {
            label: 'Monthly summary',
            description: 'Operating cost by category and product, with its trend.',
          },
          providers: {
            label: 'Providers and subscriptions',
            description: 'Providers and subscriptions with cost and renewal date.',
          },
          aiCost: { label: 'AI cost', description: 'AI cost per agent, from the run log.' },
          overview: {
            label: 'Overview',
            description: 'Income, costs and net of the month in COP, receivables and cash flow.',
          },
          revenue: {
            label: 'Subscription revenue',
            description:
              "MRR, ARR, churn and collections per product, from each product's commercial data.",
          },
          profitability: {
            label: 'Profitability',
            description: 'Margin per product and per client project, including AI cost.',
          },
          invoices: { label: 'Invoices' },
          expenses: {
            label: 'Expenses',
            description: 'Anyone requests an expense; the owner approves it before it is paid.',
          },
          rates: {
            label: 'Exchange rates',
            description: 'The daily TRM and rates entered by hand.',
          },
          reports: { label: 'Monthly reports' },
        },
      },
      clientProjects: {
        label: 'Client projects',
        description: 'Client projects run with Scrum: backlog, sprints, deliverables and reports.',
        tabs: {
          projects: { label: 'Projects' },
          backlog: {
            label: 'Backlog',
            description:
              'User stories outside any sprint; the product agent can write them from the requirements.',
          },
          sprints: {
            label: 'Sprints',
            description: 'Planning, board, review, retrospective and the client report.',
          },
          team: { label: 'Team and delivery' },
        },
      },
      marketing: {
        label: 'Marketing',
        description: 'Campaigns, editorial calendar, content, SEO and social media.',
        tabs: {
          overview: {
            label: 'Overview',
            description:
              'What waits for approval, what is due, and what each campaign and channel produced.',
          },
          campaigns: { label: 'Campaigns' },
          calendar: {
            label: 'Calendar',
            description: 'Every piece by date. Nothing is published before the owner approves it.',
          },
          review: { label: 'To approve' },
          accounts: { label: 'Social accounts' },
          metrics: { label: 'Channel figures' },
          seo: { label: 'SEO' },
        },
      },
      customerSuccess: {
        label: 'Customer success',
        description: 'Tickets, onboarding, satisfaction and churn risk.',
        tabs: {
          overview: { label: 'Overview' },
          tickets: {
            label: 'Tickets',
            description: 'Open tickets with their deadlines. The agent suggests; a person answers.',
          },
          onboarding: { label: 'Onboarding' },
          satisfaction: { label: 'Satisfaction' },
          churn: { label: 'Churn risk' },
          cancellations: {
            label: 'Cancellations',
            description:
              'Reported by the products, analyzed, a recovery proposal, then the result.',
          },
          help: { label: 'Help center' },
          policy: { label: 'Service levels' },
        },
      },
      agents: {
        label: 'AI agents',
        tabs: {
          registry: {
            label: 'Agents',
            description:
              'Each agent with department, runtime, autonomy level, status and monthly spend against budget, plus a global pause.',
          },
          runs: {
            label: 'Runs',
            description:
              'GitHub workflow runs and worker runs of every agent, with tokens and cost.',
          },
          autonomy: {
            label: 'Autonomy',
            description:
              'Each agent’s record against the rules of the next level, and promotions with their limits.',
          },
          reviews: {
            label: 'Reviews',
            description: 'Score agent runs; the scores and corrections decide promotions.',
          },
          promotions: { label: 'Promotions' },
          costs: {
            label: 'AI costs',
            description:
              'Spend by agent, action and model, cache savings, budgets and the model each action runs on.',
          },
        },
      },
      automations: {
        label: 'Automations',
        tabs: {
          scheduled: { label: 'Scheduled', description: 'Scheduled processes and their next run.' },
          events: {
            label: 'Event-triggered',
            description: 'Which event starts which process.',
          },
          queue: {
            label: 'Queue',
            description: 'Pending, running and failed jobs with their retries.',
          },
          log: { label: 'Events', description: 'The event bus log.' },
        },
      },
      knowledge: {
        label: 'Knowledge',
        tabs: {
          sources: {
            label: 'Indexed sources',
            description:
              'The docs repositories, dev-standards and CLAUDE.md files indexed as agent context, with their indexing status.',
          },
          procedures: { label: 'Procedures' },
          tools: { label: 'Tools' },
          library: {
            label: 'Knowledge base',
            description:
              'Documentation, procedures, policies, ADRs, manuals and business context in one index.',
          },
          ask: { label: 'Ask' },
          freshness: { label: 'To review' },
        },
      },
      integrations: {
        label: 'Integrations',
        tabs: {
          catalog: {
            label: 'Integrations',
            description:
              'Each integration with provider, scopes, credential reference, health and rate limits.',
          },
          sources: { label: 'Product sources' },
          github: {
            label: 'GitHub',
            description: 'Repositories with CI, open pull requests, releases and security alerts.',
          },
          activity: { label: 'Activity', description: 'Activity log of every integration.' },
          limits: {
            label: 'Limits and credentials',
            description:
              'Scopes, health, consumption limits and credential rotation of each integration.',
          },
        },
      },
      users: {
        label: 'Users and roles',
        tabs: {
          users: {
            label: 'Users',
            description:
              'People and agents with role, assigned products and status (pending, active, suspended).',
          },
          invitations: {
            label: 'Invitations',
            description: 'Single-use, expiring invitations by link and QR code.',
          },
          roles: { label: 'Roles', description: 'What each role can see and change.' },
        },
      },
      audit: {
        label: 'Audit',
        tabs: {
          log: {
            label: 'Audit log',
            description:
              'Every write and decision by people and agents, with the before and after of each change.',
          },
        },
      },
      settings: {
        label: 'Settings',
        tabs: {
          company: { label: 'Company', description: 'Company details used across Lúmina OS.' },
          departments: {
            label: 'Departments',
            description: 'Departments of the virtual office and who belongs to each.',
          },
        },
      },
    },
  },
  es: {
    groups: {
      direction: 'Dirección',
      technology: 'Tecnología',
      business: 'Negocio',
      operations: 'Operaciones',
      administration: 'Administración',
    },
    tabsLabel: 'Secciones del módulo',
    pendingTitle: 'Aún no conectado',
    stage: 'Etapa',
    plannedTitle: 'Módulo planeado',
    phase: 'Fase',
    plannedBadge: 'Planeado',
    plannedReason: 'Llega en la fase {phase}',
    search: {
      label: 'Buscar en el OS',
      placeholder: 'Ir a un módulo o sección',
      results: 'Resultados',
      empty: 'Nada coincide con "{query}"',
      emptyHint: 'Ningún módulo o sección que puedas abrir tiene ese nombre.',
      module: 'Módulo',
      section: 'Sección',
      account: 'Cuenta',
    },
    modules: {
      dashboard: { label: 'Panel ejecutivo' },
      office: {
        label: 'Oficina virtual',
        tabs: {
          floor: {
            label: 'Piso',
            description:
              'Cada agente en su escritorio, moviéndose mientras trabaja. Haz clic en uno para hablarle; sus mensajes llegan en tiempo real.',
          },
          attention: {
            label: 'Atención',
            description:
              'Lo que espera por ti: pull requests por aprobar o fusionar, checks y deploys en rojo, issues prioritarios, alertas de seguridad, aprobaciones, incidentes y tus tareas.',
          },
          live: {
            label: 'En vivo',
            description:
              'Agentes activos, tareas en curso, completadas hoy, aprobaciones pendientes y el feed de actividad en vivo.',
          },
          departments: {
            label: 'Departamentos',
            description:
              'Cada departamento con sus agentes, personas, tareas en curso y actividad.',
          },
          runs: {
            label: 'Ejecuciones',
            description:
              'Cada ejecución de agentes y automatizaciones con modelo, tokens, costo, duración, logs y evidencia. Desde aquí se interviene, cancela, aprueba o rechaza.',
          },
          executive: {
            label: 'Dirección',
            description:
              'KPIs frente a sus metas, dinero, salud de los productos, alertas abiertas y decisiones pendientes.',
          },
          kpis: { label: 'KPIs' },
          decisions: { label: 'Decisiones' },
        },
      },
      objectives: {
        label: 'Objetivos',
        tabs: {
          all: {
            label: 'Objetivos',
            description:
              'Objetivos por estado (borrador, plan propuesto, aprobado, en ejecución, hecho), cada uno con su plan, tareas, ejecuciones y actividad.',
          },
          workflows: {
            label: 'Flujos',
            description:
              'Desarrollo de funcionalidades, cancelación y entrega de proyectos entre departamentos, coordinados por el orquestador.',
          },
        },
      },
      tasks: {
        label: 'Tareas',
        tabs: {
          mine: {
            label: 'Mis tareas',
            description: 'Tareas asignadas a ti, con dependencias, vencimiento y evidencia.',
          },
          all: {
            label: 'Todas',
            description: 'Todas las tareas en lista o tablero por estado, de personas y agentes.',
          },
          scheduled: {
            label: 'Programadas',
            description: 'Tareas recurrentes con su próxima ejecución e historial.',
          },
        },
      },
      approvals: {
        label: 'Aprobaciones',
        tabs: {
          pending: {
            label: 'Pendientes',
            description:
              'Solicitudes de personas y agentes con contexto y diff antes y después, para aprobar o rechazar con comentario.',
          },
          mine: { label: 'Mis solicitudes', description: 'Cambios que solicitaste y su estado.' },
          history: {
            label: 'Historial',
            description: 'Cada decisión tomada, con su autor y comentario.',
          },
        },
      },
      products: {
        label: 'Productos',
        tabs: {
          products: { label: 'Productos' },
          services: { label: 'Servicios' },
          publicCatalog: { label: 'Catálogo público' },
          intelligence: {
            label: 'Inteligencia de producto',
            description:
              'Usuarios, cuentas, adopción de funcionalidades, retención, versiones y tendencia de actividad por producto.',
          },
          roadmap: { label: 'Roadmap' },
        },
      },
      engineering: {
        label: 'Ingeniería',
        tabs: {
          repositories: {
            label: 'Repositorios',
            description:
              'Cada repositorio con su producto, pull requests abiertos, CI en dev, último release y versión de dev-standards.',
          },
          pullRequests: {
            label: 'Pull requests',
            description:
              'Pull requests abiertos en todos los repositorios, de personas o de agentes.',
          },
          ci: { label: 'CI', description: 'Workflows fallidos por repositorio.' },
          history: {
            label: 'Historial',
            description:
              'Versiones, despliegues por entorno, tendencia de pruebas, estándares y deuda abierta por repositorio.',
          },
          releases: { label: 'Versiones' },
          deployments: { label: 'Despliegues' },
          debt: { label: 'Deuda técnica' },
          standards: {
            label: 'Cumplimiento de estándares',
            description:
              'Reglas de dev-standards verificadas por repositorio, con alertas de desviación.',
          },
          architecture: {
            label: 'Arquitectura',
            description:
              'Propuestas de implementación y ADR redactados por el agente de arquitectura.',
          },
        },
      },
      design: {
        label: 'Diseño',
        tabs: {
          systems: {
            label: 'Sistemas de diseño',
            description: 'w-ui y kairo-ui con su versión actual y sus releases.',
          },
          adoption: {
            label: 'Adopción',
            description:
              'Qué versión del sistema de diseño consume cada repositorio, con alerta cuando un producto se queda atrás.',
          },
          standards: {
            label: 'Estándares',
            description: 'Los estándares de ingeniería y diseño de dev-standards.',
          },
          catalog: {
            label: 'Versiones',
            description: 'Versiones de cada sistema de diseño y los repositorios que lo usan.',
          },
          tokens: { label: 'Cambios de tokens' },
          reviews: {
            label: 'Revisiones de UI',
            description:
              'Revisiones de UI y accesibilidad y requisitos de funcionalidades del agente de diseño.',
          },
          assets: { label: 'Identidad visual' },
        },
      },
      infrastructure: {
        label: 'Infraestructura',
        tabs: {
          inventory: {
            label: 'Inventario',
            description:
              'Por producto y entorno: proveedor, servicio, dominio, DNS, base de datos y backups.',
          },
          status: {
            label: 'Estado',
            description: 'Estado en vivo desde Vercel, Cloudflare y el VPS, más uptime.',
          },
          domains: {
            label: 'Dominios y certificados',
            description: 'Vencimientos de dominios y certificados.',
          },
          alerts: {
            label: 'Alertas',
            description: 'Alertas de infraestructura abiertas y sus tareas.',
          },
          availability: { label: 'Disponibilidad' },
          backups: { label: 'Copias y simulacros' },
          observability: { label: 'Observabilidad' },
          deploys: {
            label: 'Despliegues',
            description:
              'Despliegues y reversiones por workflows aprobados; producción requiere aprobación explícita.',
          },
        },
      },
      security: {
        label: 'Seguridad',
        tabs: {
          alerts: {
            label: 'Alertas',
            description:
              'Alertas de Dependabot, CodeQL y secret scanning por repositorio y severidad.',
          },
          checklist: {
            label: 'Checklist',
            description:
              'Controles mínimos por producto: branch protection, MFA, backup verificado y fechas de rotación de secretos.',
          },
          incidents: { label: 'Incidentes', description: 'Registro de incidentes.' },
          credentials: {
            label: 'Credenciales',
            description:
              'Referencias de credenciales con responsable, alcance y fecha de rotación; nunca los valores.',
          },
          overview: {
            label: 'Resumen',
            description: 'Vulnerabilidades abiertas, plazos, auditorías y la política de plazos.',
          },
          vulnerabilities: { label: 'Vulnerabilidades' },
          audits: { label: 'Auditorías AppSec' },
          dependencies: { label: 'Política de dependencias' },
          access: { label: 'Revisión de accesos' },
          rotations: { label: 'Rotación de secretos' },
          privacy: {
            label: 'Privacidad y cumplimiento',
            description: 'Inventario de datos personales, retención y avisos legales.',
          },
        },
      },
      crm: {
        label: 'CRM',
        tabs: {
          companies: { label: 'Empresas' },
          leads: { label: 'Prospectos' },
          contacts: {
            label: 'Contactos',
            description: 'Las personas de cada empresa, separadas del registro de la empresa.',
          },
        },
      },
      sales: {
        label: 'Ventas',
        tabs: {
          opportunities: { label: 'Oportunidades' },
          pipeline: {
            label: 'Pipeline',
            description:
              'Oportunidades por etapa con monto, moneda, responsable y fecha de cierre esperada.',
          },
          tasks: {
            label: 'Mis tareas comerciales',
            description: 'Tareas comerciales asignadas a ti dentro de tus productos.',
          },
          overview: {
            label: 'Resumen',
            description:
              'Valor del pipeline, tasa de cierre, propuestas, contratos y renovaciones próximas.',
          },
          proposals: {
            label: 'Propuestas',
            description:
              'Propuestas con versiones que la dueña aprueba antes de que alguien las envíe.',
          },
          templates: { label: 'Plantillas de propuesta' },
          contracts: {
            label: 'Contratos',
            description: 'Contratos con valor, periodo de facturación y ventana de renovación.',
          },
          demos: { label: 'Demos' },
        },
      },
      finance: {
        label: 'Finanzas',
        tabs: {
          summary: {
            label: 'Resumen mensual',
            description: 'Costo operativo por categoría y producto, con su tendencia.',
          },
          providers: {
            label: 'Proveedores y suscripciones',
            description: 'Proveedores y suscripciones con costo y fecha de renovación.',
          },
          aiCost: {
            label: 'Costo IA',
            description: 'Costo de IA por agente, desde el registro de ejecuciones.',
          },
          overview: {
            label: 'Resumen',
            description:
              'Ingresos, costos y neto del mes en COP, cuentas por cobrar y flujo de caja.',
          },
          revenue: {
            label: 'Ingresos por suscripción',
            description:
              'MRR, ARR, churn y cobros por producto, desde los datos comerciales de cada producto.',
          },
          profitability: {
            label: 'Rentabilidad',
            description: 'Margen por producto y por proyecto de cliente, incluido el costo de IA.',
          },
          invoices: { label: 'Facturas' },
          expenses: {
            label: 'Gastos',
            description: 'Cualquiera solicita un gasto; la dueña lo aprueba antes de pagarlo.',
          },
          rates: {
            label: 'Tasas de cambio',
            description: 'La TRM diaria y tasas ingresadas a mano.',
          },
          reports: { label: 'Informes mensuales' },
        },
      },
      clientProjects: {
        label: 'Proyectos de clientes',
        description: 'Proyectos de clientes con Scrum: backlog, sprints, entregables y reportes.',
        tabs: {
          projects: { label: 'Proyectos' },
          backlog: {
            label: 'Backlog',
            description:
              'Historias de usuario fuera de cualquier sprint; el agente de producto puede escribirlas desde los requisitos.',
          },
          sprints: {
            label: 'Sprints',
            description: 'Planeación, tablero, revisión, retrospectiva e informe para el cliente.',
          },
          team: { label: 'Equipo y entregas' },
        },
      },
      marketing: {
        label: 'Marketing',
        description: 'Campañas, calendario editorial, contenido, SEO y redes sociales.',
        tabs: {
          overview: {
            label: 'Resumen',
            description:
              'Lo que espera aprobación, lo que viene y lo que produjo cada campaña y canal.',
          },
          campaigns: { label: 'Campañas' },
          calendar: {
            label: 'Calendario',
            description:
              'Cada pieza por fecha. Nada se publica antes de que la propietaria lo apruebe.',
          },
          review: { label: 'Por aprobar' },
          accounts: { label: 'Cuentas sociales' },
          metrics: { label: 'Cifras por canal' },
          seo: { label: 'SEO' },
        },
      },
      customerSuccess: {
        label: 'Customer success',
        description: 'Tickets, onboarding, satisfacción y riesgo de cancelación.',
        tabs: {
          overview: { label: 'Resumen' },
          tickets: {
            label: 'Tickets',
            description:
              'Tickets abiertos con sus plazos. El agente sugiere; una persona responde.',
          },
          onboarding: { label: 'Onboarding' },
          satisfaction: { label: 'Satisfacción' },
          churn: { label: 'Riesgo de cancelación' },
          cancellations: {
            label: 'Cancelaciones',
            description:
              'Reportadas por los productos, analizadas, una propuesta de recuperación y el resultado.',
          },
          help: { label: 'Centro de ayuda' },
          policy: { label: 'Niveles de servicio' },
        },
      },
      agents: {
        label: 'Agentes IA',
        tabs: {
          registry: {
            label: 'Agentes',
            description:
              'Cada agente con departamento, runtime, nivel de autonomía, estado y gasto del mes frente al presupuesto, más una pausa global.',
          },
          runs: {
            label: 'Ejecuciones',
            description:
              'Ejecuciones de workflows de GitHub y del worker de cada agente, con tokens y costo.',
          },
          autonomy: {
            label: 'Autonomía',
            description:
              'El historial de cada agente frente a las reglas del siguiente nivel, y los ascensos con sus límites.',
          },
          reviews: {
            label: 'Revisiones',
            description:
              'Califica las ejecuciones de los agentes; los puntajes y correcciones deciden los ascensos.',
          },
          promotions: { label: 'Ascensos' },
          costs: {
            label: 'Costos de IA',
            description:
              'Gasto por agente, acción y modelo, ahorro del caché, presupuestos y el modelo de cada acción.',
          },
        },
      },
      automations: {
        label: 'Automatizaciones',
        tabs: {
          scheduled: {
            label: 'Programadas',
            description: 'Procesos programados y su próxima ejecución.',
          },
          events: { label: 'Por evento', description: 'Qué evento dispara qué proceso.' },
          queue: {
            label: 'Cola',
            description: 'Trabajos pendientes, en curso y fallidos, con sus reintentos.',
          },
          log: { label: 'Eventos', description: 'El log del bus de eventos.' },
        },
      },
      knowledge: {
        label: 'Conocimiento',
        tabs: {
          sources: {
            label: 'Fuentes indexadas',
            description:
              'Los repositorios de docs, dev-standards y los CLAUDE.md indexados como contexto de agentes, con su estado de indexación.',
          },
          procedures: { label: 'Procedimientos' },
          tools: { label: 'Herramientas' },
          library: {
            label: 'Base de conocimiento',
            description:
              'Documentación, procedimientos, políticas, ADR, manuales y contexto de negocio en un solo índice.',
          },
          ask: { label: 'Preguntar' },
          freshness: { label: 'Por revisar' },
        },
      },
      integrations: {
        label: 'Integraciones',
        tabs: {
          catalog: {
            label: 'Integraciones',
            description:
              'Cada integración con proveedor, scopes, referencia a la credencial, salud y límites de uso.',
          },
          sources: { label: 'Fuentes de producto' },
          github: {
            label: 'GitHub',
            description:
              'Repositorios con CI, pull requests abiertos, versiones y alertas de seguridad.',
          },
          activity: {
            label: 'Actividad',
            description: 'Registro de actividad de cada integración.',
          },
          limits: {
            label: 'Límites y credenciales',
            description:
              'Scopes, salud, límites de consumo y rotación de credenciales de cada integración.',
          },
        },
      },
      users: {
        label: 'Usuarios y roles',
        tabs: {
          users: {
            label: 'Usuarios',
            description:
              'Personas y agentes con rol, productos asignados y estado (pendiente, activo, suspendido).',
          },
          invitations: {
            label: 'Invitaciones',
            description: 'Invitaciones de un solo uso que vencen, por enlace y código QR.',
          },
          roles: { label: 'Roles', description: 'Qué puede ver y cambiar cada rol.' },
        },
      },
      audit: {
        label: 'Auditoría',
        tabs: {
          log: {
            label: 'Registro de auditoría',
            description:
              'Cada escritura y decisión de personas y agentes, con el antes y después de cada cambio.',
          },
        },
      },
      settings: {
        label: 'Configuración',
        tabs: {
          company: { label: 'Empresa', description: 'Datos de la empresa usados en Lúmina OS.' },
          departments: {
            label: 'Departamentos',
            description: 'Departamentos de la oficina virtual y quién pertenece a cada uno.',
          },
        },
      },
    },
  },
};
