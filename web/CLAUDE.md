# CLAUDE.md

Lúmina W OS Frontend (`lumina-w/luminaw-os-front`): React 19 + TypeScript + Vite + Tailwind CSS v4 + `@lumina-w/w-ui` SPA consuming `/api/v1/` from `lumina-w/luminaw-os-back`.

## Commands

```bash
pnpm install
pnpm dev              # http://localhost:5173 (proxies /api to VITE_API_TARGET, default http://127.0.0.1:8000)
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm build
```

## Architecture

- `src/lib/api.ts`: typed `fetch` wrapper with in-memory CSRF token fetched from `GET /api/v1/auth/csrf/`, `credentials: "include"`, and `ApiError`.
- `src/contexts/`: `AuthContext` (session + TOTP MFA bootstrap via `/api/v1/auth/me/`), `ThemeContext` (`data-theme="dark"` + `.dark` for `@lumina-w/w-ui`), `LanguageContext` (EN/ES).
- `src/components/layout/AppShell.tsx`: fixed non-scrolling light/dark sidebar, grouped navigation (role-gated `Integrations`, no Component Catalog), topbar with theme toggle, EN/ES toggle, and initials avatar menu.
- `src/pages/`: Dashboard, Products (list + tabbed detail with live replica metrics), Services, Public catalog, Clients, Sales (with transactional Win flow), Integrations (admin-only), Processes, Tools, Profile, and Login/MFA flows.

## Conventions

- Code, commits, PRs, and docs in English. UI supports English and Spanish (`src/i18n/translations.ts`).
- Use `@lumina-w/w-ui` semantic tokens (`bg-canvas`, `bg-surface`, `text-fg`, `border-border`, `bg-action`) rather than raw hex colors.
- Never push directly to `dev`, `stg`, or `main`; open PRs against `dev`.

<!-- shared-git-flow:start -->

@.claude/shared-git-flow.md

<!-- shared-git-flow:end -->
