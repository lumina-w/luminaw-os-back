# Lúmina OS business operating system roadmap

Status: approved direction (owner, 2026-12-04). Phases and stages are ordered by dependency, not by date. A phase starts when the previous one meets its acceptance criteria, except where a trigger is named.

This roadmap turns Lúmina OS from a back-office panel into the operating system of Lúmina W: one place to centralize resources, orchestrate people, AI agents and deterministic automations, and supervise results, cost and security. The commercial integration program (`ipi-program/`, `roadmap.md`) runs as a parallel track and feeds Products and Finance.

## Principles

1. Every business process can be run by a person, an AI agent, a deterministic automation or a mix of them, through the same modules, tasks and approvals.
2. Modules work without AI. Agents use module capabilities only through controlled tools with explicit contracts and permissions.
3. Lúmina OS consumes external platforms (GitHub, Vercel, Cloudflare, Hostinger, payment providers); it never replicates them. State is read through provider APIs by scheduled jobs with read-only credentials. MCP servers are agent tools for actions, scoped and gated by approval.
4. Credentials live only in deployment environment variables or the password manager. Lúmina OS stores references (name, owner, scope, rotation date), never values.
5. Modular monolith with independent workers: one Django backend, a PostgreSQL-backed job queue, and the React front (`luminaw-os-front`) as the single UI. The server-rendered `os_ui` panel is frozen; Django admin stays for staff.
6. Production deploys, data deletion, credentials, money movements and contractual commitments always need a specific human approval, whatever the agent's autonomy level.

## Target modules

| # | Module | Phase (basic) | Phase (complete) |
|---|---|---|---|
| 01 | Executive direction | 1 | 4 |
| 02 | Product management | existing | 4 |
| 03 | Software engineering | 1 | 3 |
| 04 | Design and UX | 1 | 3 |
| 05 | Infrastructure and DevOps | 1 | 3 |
| 06 | Security and compliance | 1 | 3 |
| 07 | CRM and customers | 1 | 2 |
| 08 | Sales | 1 | 2 |
| 09 | Marketing and social media | 5 | 5 |
| 10 | Client projects (Scrum) | 2 | 2 |
| 11 | Finance | 1 (costs) | 2 |
| 12 | Support and customer success | 5 | 5 |
| 13 | Business knowledge | 1 | 4 |
| 14 | AI agents center | 1 | 6 |
| 15 | Automation and processes | 1 | 6 |
| 16 | Administration and governance | 1 | 3 |

Navigation (shown complete from Phase 1; modules not yet built appear as "Planned"):

- Direction: Executive dashboard, Virtual office, Approvals
- Technology: Products, Engineering, Design, Infrastructure, Security
- Business: CRM, Sales, Marketing, Client projects, Finance, Customer success
- Operations: AI agents, Automations, Knowledge, Integrations
- Administration: Users and roles, Audit, Settings

The Phase 1 UI structure (pages, tabs and content per module) is in [business-os-ui-phase-1.md](business-os-ui-phase-1.md).

## Core domain model

Shared by people and agents; introduced in Phase 1 and reused by every later module.

| Entity | Purpose |
|---|---|
| Objective | What the owner asks for, in plain language. The orchestrator turns it into a plan. |
| Task | Unit of work: assignee (person or agent), department, product, status, priority, dependencies, due date, evidence. |
| Run | One execution attempt by an agent or automation: model, tokens, cost, duration, outcome, logs, evidence links. |
| Approval | A pending human decision with requester, context, proposed change and decision history. |
| Event | Something that happened inside or outside Lúmina OS (PR opened, CI failed, task done, certificate expiring) and can trigger a process. |
| Agent | Administrable worker identity (see "Agent specification"). |

## Autonomy levels

| Level | Name | What the agent may do |
|---|---|---|
| 0 | Observation | Read information and produce reports. |
| 1 | Assistance | Prepare proposals, analyses and recommendations. |
| 2 | Controlled execution | Act after a human approval of each action. |
| 3 | Limited autonomy | Run pre-authorized operations within rules and limits. |
| 4 | Operational autonomy | Run complete processes in a bounded scope, with supervision and a kill switch. |

Every agent starts at level 0 or 1. Promotion to a higher level is an owner decision based on the agent's evaluation history (Phase 6).

## Agent specification

Each agent is a record in Lúmina OS, not a prompt in a repository: identity and department; objectives and responsibilities; operating instructions; knowledge sources; authorized tools and integrations; permissions and limits; autonomy level; execution budget (per run and per month); approval rules; task and run history; performance indicators.

Runtimes:

- Code agents keep running in GitHub Actions (`lumina-w/agents`: dev agent, docs sync, code review). Lúmina OS registers them, dispatches work to them through issues and labels, and ingests their runs through GitHub webhooks.
- Business agents (orchestrator, product, operations, AppSec, commercial, finance, customer success, marketing) run in the Lúmina OS worker on the Claude API, billed per use so every run records its cost.

## Phase 1. Governance and operational virtual office

Objective: the owner gives an objective to Lúmina OS, the orchestrator splits it into tasks, assigns them to agents or people, asks for approval where required, and everything is visible in the virtual office. A developer or salesperson can join with scoped access from day one.

### Stage 1.0. Unblock

- Restore GitHub Actions for the organization; CI green on `dev`.
- Promote `dev` to `main` and bring production up to date.
- Fix `POST /api/v1/products/<id>/refresh`: admin only and asynchronous, so pages never call a producer.
- Single UI: React front plus `/api/v1/`; freeze `os_ui` templates; add edit and delete endpoints the front lacks.
- PostgreSQL-backed job queue (Procrastinate) replacing the `sync` sleep loop; sync jobs move onto it.
- Retire the stale `luminaw-os-preview` worktree.

Acceptance: CI and CD green; production on `main`; sync jobs run from the queue with retries and history.

### Stage 1.1. Governance

- Roles Owner, Development, Commercial and Read-only with per-product scope, as specified in `roles-and-permissions.md`, enforced in views and in the API.
- Single-use, expiring invitations (link and QR), account creation with TOTP, pending until the owner approves; suspend and reactivate; revoke invitations.
- Generic `Approval` model used by people and, later, agents: create, edit and delete requests from Development and Commercial stay pending until approved.
- Audit log with object reference and before/after diff for every write and decision.
- Agent principal type: an agent is a non-human identity with a role, product scope and its own audit trail.

Acceptance: a test developer invited, enrolled and approved sees only assigned products; their edits wait for approval; every action is in the audit log.

### Stage 1.2. Task and automation engine

- Objectives, tasks, dependencies, events, scheduled tasks, retries and execution history on the job queue.
- Event bus inside Lúmina OS: modules publish events, processes subscribe.
- "My tasks" view for any person; approvals inbox for the owner.

Acceptance: a scheduled task and an event-triggered task run, retry on failure and show their history; a person completes an assigned task from the UI.

### Stage 1.3. AI agents center and GitHub integration

- Agent registry with the full specification, autonomy level, budget and approval rules.
- Run log with model, tokens, cost, duration, outcome and evidence; global and per-agent pause.
- Integration Hub foundation: integration records (provider, scopes, credential reference, health, rate limits, activity log). Product sources from `integrations/` become integrations of kind "product".
- GitHub App (read): repositories, issues, pull requests, checks, workflow runs, Dependabot, CodeQL and secret-scanning alerts, `package.json` dependencies. Write: create issues and labels only.
- Existing GitHub agents registered (dev agent, docs sync, code review); their runs appear in Lúmina OS through webhooks.

Acceptance: a dev agent run triggered in GitHub appears in Lúmina OS with status and links; pausing an agent blocks new dispatches to it.

### Stage 1.4. Virtual office

- Operations center: active agents, tasks in progress, completed today, pending approvals, activity per department, live activity feed, approval center.
- Actions: inspect a run, intervene (add instructions), cancel, approve or reject.
- Departments as in the virtual office structure: Engineering, Product, Design, Commercial, Marketing, Finance, Customer success, Operations, each with its agents and people.
- Full navigation with planned modules marked; minimal executive dashboard (products, active work, alerts, pending decisions).

Acceptance: the office shows real activity from the GitHub agents and from queue jobs, refreshed without reloading; a run can be cancelled from it.

### Stage 1.5. Basic platform: infrastructure, security, design and costs

- Infrastructure: inventory per product and environment (provider, server or service, domain, DNS, certificate, database, backups, links); live status from Vercel, Cloudflare and the Hostinger VPS APIs; uptime checks; certificate and domain expiry alerts.
- Security: alerts aggregated per repository; minimum checklist per product (branch protection, MFA, verified backup, secret rotation dates); incident register.
- Design: registry of design systems (`w-ui`, `kairo-ui`) and their releases; which version each repository consumes; alert when a product falls behind; links to the `dev-standards` engineering and design standards.
- Engineering (basic): per-repository view of open PRs, CI status, releases and `dev-standards` version in use.
- Finance (costs): providers and subscriptions with cost and renewal date; AI cost per agent from the run log; monthly cost summary.

Acceptance: every product shows where it runs, with live status of at least its domain, certificate and deployment; an expiring certificate raises an alert and a task; monthly operating cost is visible.

### Stage 1.6. Orchestrator and first agents

- Orchestrator (level 1 to 2): receives an objective, proposes a plan of tasks with assignees, waits for approval, dispatches, follows up and reports.
- Product agent (level 1): turns an idea into a GitHub issue with acceptance criteria, using the product docs and `CLAUDE.md` files as context.
- Engineering: reuses the dev agent; the task creates the issue with `dev-ft-ready` or `dev-ft-small`, and the PR outcome returns to the task.
- QA and review: existing CI and code review, reported as runs.
- Documentation: existing docs sync, reported as runs.
- Operations agent (level 0): daily briefing (products, CI, deploys, open PRs, alerts, costs, pending approvals) and platform health.
- AppSec agent (level 1): weekly triage of security alerts into prioritized tasks.
- Knowledge (basic): `*-docs` repositories, `dev-standards` and repository `CLAUDE.md` files indexed as agent context.

Acceptance: an objective written in Lúmina OS ends, after one plan approval, in a green PR to `dev` without manual work; the daily briefing arrives; every run records its cost.

### Stage 1.7. Commercial base

- Opportunities with amount, currency, owner and expected close date; contacts separate from companies; commercial tasks assignable to a salesperson; per-product scope for the Commercial role.

Acceptance: a test salesperson manages their own pipeline within assigned products; changes follow the approval rules.

### Phase 1 acceptance

1. An objective goes from request to approved plan to tasks executed by agents.
2. An engineering task ends in a green PR to `dev`; promotion to `main` stays with the owner.
3. The virtual office shows live who does what, what it costs and what awaits approval, and can cancel any run.
4. The daily briefing arrives every day.
5. A test developer and a test salesperson work with scoped access and approvals.
6. Infrastructure, security alerts, design system versions and operating costs are visible per product.

## Phase 2. Client projects, finance and commercial cycle

Objective: run custom software projects for clients end to end, and know the company's real income and profitability.

### Stage 2.1. Complete commercial cycle

- Quotes and proposals (templates, versions, approval before sending), contracts with status and renewal dates, demos, conversions, renewals and upsells.
- Commercial agent (level 1 to 2): drafts follow-ups and proposals; nothing is sent without approval.
- Won opportunity creates a client project.

### Stage 2.2. Client projects with Scrum

- Project, client, contract, requirements, product backlog, user stories, sprints (planning, board, review, retrospective), deliverables, estimates, schedule, milestones.
- Built on Phase 1 tasks: stories and sprint items are tasks; agents and people are team members.
- Each project gets its repositories from `dev-standards` templates and the same agent pipeline (product agent writes stories, dev agent implements, QA and AppSec validate).
- Client-facing progress report generated per sprint, approved before sending.

### Stage 2.3. Complete finance

- Income and expenses, invoicing of projects and services, cash flow, operating costs from Phase 1.
- Subscription revenue from the commercial integration (parallel track): MRR, ARR, churn and revenue per product, in COP with the daily TRM.
- Profitability per product and per project (estimated vs actual effort and cost, including AI cost).
- Finance agent (level 0 to 1): monthly report, anomalies, renewal reminders. Money movements always need approval.

Phase 2 acceptance: a test project goes from won opportunity to sprints with agent work and a client report; monthly income, costs and profitability per product and project are visible.

## Phase 3. Platform depth: engineering, infrastructure, security, design and governance

### Stage 3.1. Engineering

- Releases and deployments history, technical debt register, test suite health, `dev-standards` conformance per repository, standards drift alerts.
- Architecture agent (level 1): implementation proposals and ADR drafts for objectives that need design.

### Stage 3.2. Infrastructure and DevOps

- Backups automation status and restore drills, availability and performance metrics, logs and observability links.
- DevOps agent (level 2): deploy and rollback actions through approved workflows only; production always needs a specific approval.

### Stage 3.3. Security and compliance

- Vulnerability lifecycle, AppSec audits (SAST and DAST runs as tasks), dependency policy, access reviews (people, agents, integrations), secret rotation workflow, privacy and compliance register (personal data inventory, retention, legal notices).
- Incident management with timeline, responsible, postmortem.

### Stage 3.4. Design and UX

- Component catalog versions, design token changes, UI and accessibility audits per product, visual identity assets.
- Design agent (level 1): UI audits and requirements for features.

### Stage 3.5. Governance

- Integrations catalog complete (scopes, health, consumption limits), credential references with rotation alerts, company settings, audit exports.

## Phase 4. Product and business intelligence

- Product management: roadmaps, features, plans, active and inactive users, versions and environments, adoption and retention metrics from the commercial integration.
- Executive direction: KPIs and objectives, revenue and profitability, product health, alerts and decisions, trends over time.
- Business knowledge: technical documentation, operating procedures, policies, ADRs, manuals and business context with semantic search for people and agents; knowledge freshness checks.

Phase 4 acceptance: the executive dashboard reproduces hand-computed KPIs; agents answer with cited internal sources.

## Phase 5. Growth: marketing, social media, support and customer success

Trigger: first paying customers or an active acquisition push, whichever comes first.

### Stage 5.1. Marketing and social media

- Campaigns, editorial calendar, content, SEO, acquisition channels, metrics and attribution; social media scheduling through provider APIs.
- Marketing agent (level 1 to 2): content drafts and calendar proposals; publishing needs approval until promoted.

### Stage 5.2. Support and customer success

- Tickets, reported incidents linked to engineering tasks, onboarding, satisfaction, churn risk, knowledge base for customers.
- Customer success agent (level 1 to 2): triage, suggested answers, churn risk analysis.
- Cancellation process: product reports cancellation, finance metrics update, CRM status updates, customer success analyzes, commercial agent prepares a recovery proposal, approval, result recorded.

## Phase 6. Business autonomy

- Agent evaluation: quality scoring of runs, success rates, cost per outcome, human corrections.
- Autonomy promotions per agent (levels 3 and 4) by owner decision, with limits, budgets and a kill switch.
- Cross-department workflows end to end (feature development, cancellation, project delivery) with the orchestrator coordinating departments.
- Cost optimization: model choice per task, caching, budget alerts.

## Parallel track: commercial integration

Mikairo pilot in production, then TerraCore and OKRoot with billing capabilities (`ipi-program/`, `roadmap.md`). It feeds Finance (Phase 2.3) and Product management (Phase 4).
