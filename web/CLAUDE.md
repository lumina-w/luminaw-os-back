# CLAUDE.md

Lúmina W OS Frontend (`lumina-w/luminaw-os-front`): React 19 + TypeScript + Vite + Tailwind CSS v4 + `@lumina-w/w-ui` SPA consuming `/api/v1/` from `lumina-w/luminaw-os-back`.

## Commands

```bash
pnpm install
pnpm dev -- --host 127.0.0.1 --port 5173 # http://luminaw-os-front.localhost:5173 (proxies /api to VITE_API_TARGET)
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
- `src/navigation.tsx`: the Phase 1 module map of `docs/business-os-ui-phase-1.md` (luminaw-os-back): five sidebar groups, each module's path, icon, URL-driven tabs, role and section visibility (`role`, `sections` from `/api/v1/auth/me/`), planned modules and legacy redirects. Routes and the sidebar are generated from it; module copy lives in `src/i18n/modules.ts`.
- `src/components/layout/ModulePage.tsx`: renders a module with w-ui `Tabs` bound to the URL. A tab without an `element` has no backend yet and shows a pending panel with its roadmap stage; never fill it with sample data.
- `src/pages/`: Dashboard, Products (list + tabbed detail; a product with an integration source renders every tab from the producer's API replica through `src/components/products/producerTabs.tsx`: overview, metrics and activity, plans, features, FAQs, reference clients, environments and links, public copy; products without a source keep their Lúmina OS record), Services, Public catalog, Clients (CRM companies tab), Sales (with transactional Win flow), Integrations product sources (owner only), Processes and Tools (Knowledge tabs), Approvals (pending, mine and history tabs; owner decisions), Audit log (owner only, `/api/v1/audit/`, person or agent actor), Agents registry (owner only: register agents, issue and revoke their tokens), People and Invitations (Users module, owner only), Handbook (`/handbook`, linked from the navbar, every member reads it and the owner writes it through `/api/v1/handbook/`; `ModulePage` shows a help link to each article tied to the module), Profile (name, photo, and email and password changes confirmed with an authenticator code through `/api/v1/profile/`; the role stays read-only there), Login/MFA flows, the public invitation page (`/invite/:token`) and the pending, rejected or suspended account screen (`account_status`). `src/lib/approvals.ts` decides who sees edit controls (owner, or a collaborator with `requestable_sections`) and recognises a write that came back as a pending approval (`202`).

## Conventions

- Code, commits, PRs, and docs in English. UI supports English and Spanish (`src/i18n/translations.ts`).
- `@lumina-w/w-ui` is the sole source of truth for components, styles, tokens, variables, icons, fonts, and brand assets. Never create local substitutes, visual overrides, or hardcoded design values. Add missing design primitives upstream in WUI. The app owns layout composition, routes, and translations.
- Never push directly to `dev`, `stg`, or `main`; open PRs against `dev`.

<!-- shared-git-flow:start -->

@.claude/shared-git-flow.md

<!-- shared-git-flow:end -->
