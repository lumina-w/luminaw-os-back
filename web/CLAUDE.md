# CLAUDE.md

Lúmina W OS Frontend (`lumina-w/luminaw-os-front`): React 19 + TypeScript + Vite + Tailwind CSS v4 + `@lumina-w/w-ui` SPA consuming `/api/v1/` from `lumina-w/luminaw-os-back`.

## Lúmina W agent standard

@AGENTS.md

@.agents/agent-standard.md

Byte-for-byte copy of `docs/agent-standard.md` in
`lumina-w/engineering-standards` (`v0.23.0`). Not edited here. The rest of
this file is specific to this repo and wins where they overlap.

## Commands

```bash
pnpm install
pnpm dev # http://luminaw-os-front.localhost:5173 (proxies /api to VITE_API_TARGET)
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm build
```

## Architecture

- `src/lib/api.ts`: typed `fetch` wrapper with in-memory CSRF token fetched from `GET /api/v1/auth/csrf/`, `credentials: "include"`, and `ApiError`.
- `src/contexts/`: `AuthContext` (session + TOTP MFA bootstrap via `/api/v1/auth/me/`), `ThemeContext` (WUI `data-theme` on the document root), `LanguageContext` (EN/ES).
- `src/components/layout/AppShell.tsx`: WUI sidebar and responsive navbar. The app supplies localized labels, routes, role-based navigation, and light/dark and EN/ES state.
- `src/styles/app.css`: imports WUI fonts, tokens, theme, and compiled component styles. Tailwind compiles layout utilities.
- `src/navigation.tsx`: the Phase 1 module map of `docs/business-os-ui-phase-1.md` (luminaw-os-back): five sidebar groups, each module's path, icon, URL-driven tabs, role and section visibility (`role`, `sections` from `/api/v1/auth/me/`), planned modules and legacy redirects. A tab may also carry its own `visible` rule. Routes and the sidebar are generated from it; module copy lives in `src/i18n/modules.ts`.
- `src/components/layout/ModulePage.tsx`: renders a module with w-ui `Tabs` bound to the URL. A tab without an `element` has no backend yet and shows a pending panel with its roadmap stage; never fill it with sample data.
- `src/pages/`: Dashboard, Products (list + tabbed detail; a product with an integration source renders every tab from the producer's API replica through `src/components/products/producerTabs.tsx`: overview, metrics and activity, plans, features, FAQs, reference clients, environments and links, public copy, plus the technical profile tab of `src/components/products/TechnicalProfilePanel.tsx` (surfaces per environment, repositories and stack, which the owner edits through `PATCH /api/v1/products/<id>/technical/`, each save sending the whole list); products without a source keep their Lúmina OS record; owner and read-only also get the operations tab), Services, Public catalog, Clients (CRM companies tab), Sales (with transactional Win flow), Integrations product sources (owner only), Processes and Tools (Knowledge tabs), Approvals (pending, mine and history tabs; owner decisions), Audit log (owner only, `/api/v1/audit/`, person or agent actor), Agents center (owner only: register agents, edit their specification in `src/components/agents/AgentSpecFields.tsx`, pause and resume them or all of them, issue and revoke tokens, run log with cancel and intervene in `RunDetailDialog`), Integration hub (`HubPages.tsx`: repositories, pull requests, security alerts, dependencies), Virtual office (`/office` is the floor, `OfficeFloorPage.tsx`: the agents drawn at their desks by `src/components/office/OfficeScene.tsx`, an SVG scene coloured only with w-ui tokens that animates working agents and their latest messages, polled every 3 seconds, plus the office channel and a conversation per agent where the owner gives work; live counters at `/office/live`), executive summary (`OfficePages.tsx`) and company settings, Platform (`PlatformPages.tsx`: infrastructure, security posture, incidents, credentials metadata, design systems, costs; built on `src/components/platform/RecordCards.tsx`), Orchestration (`OrchestrationPages.tsx`: objective plan review and approval, daily briefing, knowledge index and search), Commercial (`CommercialPages.tsx`: contacts, pipeline by stage, commercial tasks, the role matrix; opportunities carry amount, currency, owner, expected close and kind), the commercial cycle (`SalesCyclePages.tsx`: sales overview, proposals with versions, owner approval and the commercial agent, proposal templates, contracts with renewals, demos), Client projects (`ProjectPages.tsx`: projects with planned against actual, backlog with the product agent, sprints with board, review, retrospective and the client report, team, deliverables and milestones; the chosen project lives in `?project=`), Finance (`FinancePages.tsx`: month overview and cash flow in COP, subscription revenue, profitability, invoices, expenses that anyone requests and the owner approves, exchange rates, monthly reports; tabs other than expenses are for the owner and read-only users), Engineering history, releases, deployments, technical debt, standards conformance and architecture proposals with the architecture agent (`EngineeringPages.tsx`), availability, backups and restore drills, observability links and deploys through approved workflows that the owner approves for production (`OperationsPages.tsx`), security overview with the deadlines policy, vulnerabilities, AppSec audits, dependency policy, access reviews, secret rotation and the privacy register (`SecurityPages.tsx`, which also holds the incident timeline and postmortem used by the incidents tab), design system versions, token changes, design agent reviews and brand assets (`DesignPages.tsx`), integration limits and credentials (`GovernancePages.tsx`; the audit log also exports CSV), product intelligence (users, accounts, feature adoption, retention cohorts, versions, trend) and roadmaps (`IntelligencePages.tsx`, Products module), the executive dashboard with KPIs against targets, KPI definitions and manual values, and the decision log (`ExecutivePages.tsx`, Virtual office module), the knowledge base, its review queue and questions to the knowledge agent with cited sources (`KnowledgeBasePages.tsx`, Knowledge module; copy in `src/i18n/phase4.ts`), marketing (`MarketingPages.tsx`: overview with attribution by campaign, channel and sign-up source, campaigns with the marketing agent's calendar, the editorial calendar and its approval queue where only the owner approves and publishes, social accounts, channel figures, SEO keywords) and customer success (`CustomerSuccessPages.tsx`: overview, tickets with deadlines, the agent's triage and suggested answer, the conversation and escalation to engineering, onboarding steps, CSAT and NPS, churn risk with the agent's analysis, the cancellation process with its recovery proposal, the help center and the service levels; copy of both in `src/i18n/phase5.ts`), business autonomy (`AutonomyPages.tsx`: in the AI agents module each agent's scorecard against the next level's rules with promotion requests and lowering, run reviews, promotions the owner approves with limits, and AI costs with cache savings, budgets, cheaper-model suggestions and the model of each action; in Objectives the cross-department workflows; the agent specification offers levels 0 to 2 and a daily run limit; copy in `src/i18n/phase6.ts`), all built on `src/components/platform/shared.tsx` (`Moves`, which can also PATCH and send fixed values, `AgentButton`, choice and date helpers) with their copy in `src/i18n/phase3.ts`, Tasks (my tasks and all for everyone, scoped by the API; owner creates; detail dialog with runs, history and the start, block, complete with evidence, cancel and retry moves the API allows in `can`), Objectives (owner and read-only, with progress and their tasks), Automations (owner only: schedules, event triggers, the run queue and the event log; `src/components/work/TaskFields.tsx` is the task form shared with schedule and trigger templates, fed by `/api/v1/work/catalog/`), People and Invitations (Users module, owner only; the owner edits a collaborator's first and last name, and the username and company email shown disabled follow from them), Handbook (`/handbook`, linked from the navbar, every member reads it and the owner writes it through `/api/v1/handbook/`; `ModulePage` shows a help link to each article tied to the module), Profile (a read-only summary with sections as a w-ui `List` and the sign-out button; its "Edit profile" button opens `src/components/profile/ProfileEditDialog.tsx`: a personal data tab (w-ui `AvatarUpload` for the photo, then name, email, username and the read-only role; only the owner edits names, username and email, others see them disabled; email on `@luminaw.co`, with a code when it changes) and a security tab (password with the current one and a code, then the authenticator, replaced in a dialog stacked in place of the editor) through `/api/v1/profile/`, `/api/v1/profile/password/` and `/api/v1/profile/authenticator/`), Login/MFA flows, the public invitation page (`/invite/:token`) and the pending, rejected or suspended account screen (`account_status`). `src/lib/approvals.ts` decides who sees edit controls (owner, or a collaborator with `requestable_sections`) and recognises a write that came back as a pending approval (`202`).

## Deployment

`Dockerfile` (SPA on an unprivileged nginx, `deploy/nginx.conf`) and `.github/workflows/cd.yml` (push to `main`: build, Trivy, GHCR, deploy by digest on the `lumina-os-vps` runner via `luminaw-os-deploy front <digest>` from `lumina-w/luminaw-os-back`). Same origin as the API in production: the edge routes `/api/`, `/admin/`, `/static/` to Django.

## Conventions

- Code, commits, PRs, and docs in English. UI supports English and Spanish (`src/i18n/translations.ts`).
- `@lumina-w/w-ui` is the sole source of truth for components, styles, tokens, variables, icons, fonts, and brand assets. Never create local substitutes, visual overrides, or hardcoded design values. Add missing design primitives upstream in WUI. The app owns layout composition, routes, and translations.
- Never push directly to `dev`, `stg`, or `main`; open PRs against `dev`.

<!-- shared-git-flow:start -->

@.claude/shared-git-flow.md

<!-- shared-git-flow:end -->
