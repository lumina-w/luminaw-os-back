# Lúmina OS Phase 1 UI structure

Status: proposal (2026-12-04). Scope: Phase 1 of [business-os-roadmap.md](business-os-roadmap.md) only. The React front (`luminaw-os-front`) is the single UI; stage numbers refer to that roadmap.

## Global navigation

The sidebar shows all five groups from Phase 1. Modules not built yet appear disabled with a "Planned" badge.

| Group | Phase 1 items | Planned |
|---|---|---|
| Direction | Executive dashboard, Virtual office, Objectives, Tasks, Approvals | |
| Technology | Products, Engineering, Design, Infrastructure, Security | |
| Business | CRM, Sales, Finance (costs only) | Client projects (Phase 2), Marketing (Phase 5), Customer success (Phase 5) |
| Operations | AI agents, Automations, Knowledge, Integrations | |
| Administration | Users and roles, Audit, Settings | |

Top bar:

- "New objective" button, also opened with Cmd+K: the entry point to the orchestrator.
- Bell with the count of pending approvals.
- Live indicator.
- User menu, which takes over the current Profile page.

Existing pages move as follows:

- Services and Public catalog become tabs of Products.
- Clients becomes CRM; Opportunities becomes Sales.
- Processes and Tools become tabs of Knowledge.
- Integrations becomes the Integration Hub.

## Pages, tabs and content

### Direction

| Page (stage) | Tabs | Content |
|---|---|---|
| Executive dashboard `/` (1.4) | None | Tiles: active products, work in progress, open alerts, pending decisions, cost of the month. Below: status per product (deploy, domain, certificate, CI), recent alerts and the five most urgent approvals. |
| Virtual office `/office` (1.4) | **Live**: counters (active agents, tasks in progress, completed today, pending approvals), live activity feed and side panel of approvals. **Departments**: the eight departments with their agents, people, tasks in progress and activity. **Runs**: table of runs. | Run detail opens in a side panel with logs, evidence, model, tokens, cost and duration. Actions: intervene (add instructions), cancel, approve or reject. |
| Objectives `/objectives` (1.2, 1.6) | List by status: draft, plan proposed, approved, running, done. Detail tabs: **Plan**, **Tasks**, **Runs**, **Activity**. | The Plan tab shows the tasks proposed by the orchestrator, with assignee (person or agent) and dependencies, and an "Approve plan" button. |
| Tasks `/tasks` (1.2) | **My tasks**, **All** (list or board by status), **Scheduled**. | Detail: assignee, department, product, priority, due date, dependencies, evidence (issue, PR, checks), runs and history. |
| Approvals `/approvals` (1.1) | **Pending**, **My requests**, **History**. | Requester (person or agent), context and the proposed change as a before/after diff. Approve or reject with a comment. |

### Technology

| Page (stage) | Tabs | Content |
|---|---|---|
| Products `/products` | List page tabs: **Products**, **Services**, **Public catalog**. | The current pages, regrouped. |
| Product detail `/products/:slug` | **Overview** (with links), **Work**, **Engineering**, **Infrastructure**, **Security**, **Metrics**, **Commercial** (commercial profile and clients together), **Public catalog**. | Work, Engineering, Infrastructure and Security are the global modules filtered to the product. Metrics and Commercial already exist. |
| Engineering `/engineering` (1.5) | **Repositories**, **Pull requests**, **CI**. | Repositories: product, open PRs, CI status on `dev`, latest release and `dev-standards` version. Pull requests: open across repositories, marked as opened by a person or an agent. CI: failed workflow runs. |
| Design `/design` (1.5) | **Design systems**, **Adoption**, **Standards**. | Design systems: `w-ui` and `kairo-ui` with version and releases. Adoption: repository by consumed version matrix, with an alert when a product falls behind. Standards: links to `dev-standards`. |
| Infrastructure `/infrastructure` (1.5) | **Inventory**, **Status**, **Domains and certificates**, **Alerts**. | Inventory per product and environment (provider, service, domain, DNS, database, backups). Status: live from Vercel, Cloudflare and the VPS, plus uptime. Domains and certificates: expiry dates. |
| Security `/security` (1.5) | **Alerts**, **Checklist**, **Incidents**. | Alerts: Dependabot, CodeQL and secret scanning per repository and severity. Checklist: product by control matrix (branch protection, MFA, verified backup, secret rotation). Incidents: register. |

### Business

| Page (stage) | Tabs | Content |
|---|---|---|
| CRM `/crm` (1.7) | **Companies**, **Contacts**. | Contacts separate from companies. Company detail: contacts, opportunities, products and activity. |
| Sales `/sales` (1.7) | **Pipeline** (kanban by stage), **List**, **My commercial tasks**. | Amount, currency, owner and expected close date, scoped to the products assigned to the Commercial role. |
| Finance `/finance` (1.5) | **Monthly summary**, **Providers and subscriptions**, **AI cost**. | Monthly summary: cost by category and product, with trend. Providers: cost and renewal date. AI cost: per agent, from the run log. Income shows as "Phase 2". |

### Operations

| Page (stage) | Tabs | Content |
|---|---|---|
| AI agents `/agents` (1.3) | List: name, department, runtime (GitHub or worker), autonomy level, status, monthly spend against budget, and a **global pause** button. Detail tabs: **Specification**, **Autonomy and limits**, **Runs**, **Tasks**, **Indicators**. | Specification: objectives, instructions, knowledge sources, tools and permissions. Autonomy and limits: level 0 to 4, budget per run and per month, approval rules. |
| Automations `/automations` (1.2) | **Scheduled**, **Event-triggered**, **Queue**, **Events**. | Scheduled: cron and next run. Event-triggered: which event starts which process. Queue: pending, running and failed jobs with retries. Events: the event bus log. |
| Knowledge `/knowledge` (1.6) | **Indexed sources**, **Procedures**, **Tools**. | Indexed sources: `*-docs` repositories, `dev-standards` and `CLAUDE.md` files with indexing status. Procedures and Tools are the current Processes and Tools pages. |
| Integrations `/integrations` (1.3) | **Integrations**, **Product sources**, **Activity**. | Integrations: provider, scopes, credential reference (never its value), health and rate limits. Product sources: the current sync page. |

### Administration

| Page (stage) | Tabs | Content |
|---|---|---|
| Users and roles `/admin/users` (1.1) | **Users**, **Invitations**, **Roles**. | Users: people and agents, filterable by type, with role, assigned products and status (pending, active, suspended). Invitations: link and QR, expiry, revoke. Roles: read-only permission matrix. |
| Audit `/admin/audit` (1.1) | None | Table filterable by actor (person or agent), action, object and date, with the before/after diff of each change. |
| Settings `/admin/settings` | **Company**, **Departments**. | Basic version; full settings arrive in stage 3.5. |

## Visibility by role

| Role | Sees |
|---|---|
| Owner | Everything. |
| Development | Technology, Tasks and Approvals (own requests), scoped to assigned products. |
| Commercial | Business (CRM and Sales), Tasks and Approvals, scoped to assigned products. |
| Read-only | Everything except Administration, without editing. |

## Build order by stage

1. **1.0:** React front as the single UI, with the full new navigation and planned modules marked.
2. **1.1:** Users and roles, Invitations, Approvals and Audit.
3. **1.2:** Objectives, Tasks and Automations.
4. **1.3:** AI agents and Integrations.
5. **1.4:** Virtual office and Executive dashboard.
6. **1.5:** Engineering, Design, Infrastructure, Security, Finance and the new product detail tabs.
7. **1.6:** End-to-end "New objective" flow and Knowledge.
8. **1.7:** CRM and Sales.
