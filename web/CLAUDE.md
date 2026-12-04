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
- `src/contexts/`: `AuthContext` (session + TOTP MFA bootstrap via `/api/v1/auth/me/`), `ThemeContext` (WUI `data-theme` on the document root), `LanguageContext` (EN/ES).
- `src/components/layout/AppShell.tsx`: WUI sidebar, responsive navbar, avatar, and account menu. The app supplies localized labels, routes, role-based navigation, and light/dark and EN/ES state.
- `src/styles/app.css`: imports WUI fonts, tokens, theme, and compiled component styles. Tailwind compiles layout utilities.
- `src/pages/`: Dashboard, Products (list + tabbed detail with live replica metrics), Services, Public catalog, Clients, Sales (with transactional Win flow), Integrations (admin-only), Processes, Tools, Profile, and Login/MFA flows.

## Conventions

- Code, commits, PRs, and docs in English. UI supports English and Spanish (`src/i18n/translations.ts`).
- `@lumina-w/w-ui` is the sole source of truth for components, styles, tokens, variables, icons, fonts, and brand assets. Never create local substitutes, visual overrides, or hardcoded design values. Add missing design primitives upstream in WUI. The app owns layout composition, routes, and translations.
- Never push directly to `dev`, `stg`, or `main`; open PRs against `dev`.

<!-- shared-git-flow:start -->

@.claude/shared-git-flow.md

<!-- shared-git-flow:end -->
