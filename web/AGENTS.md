# AGENTS.md

Rules for any coding agent that edits `luminaw-os-front`. `CLAUDE.md` holds the
same rules for Claude Code; if the two ever differ, `CLAUDE.md` wins and this
file is fixed in the same change.

## Lúmina W agent standard (mandatory)

Every agent (Claude Code, Codex, Cursor, Copilot or any other), on anyone's
machine or in CI, follows [`.agents/agent-standard.md`](.agents/agent-standard.md):
the Lúmina W agent standard (branches, commits, verification, collision
checks, PRs, merge limits, docs, developing inside the container). It is a
byte-for-byte copy of `docs/agent-standard.md` in
`lumina-w/engineering-standards` (`v1.4.0`): never edit it here; change it
there and recopy it. This file and `CLAUDE.md` add only what is specific to
this repo and win where they overlap.

## Scope

Private React SPA for Lúmina W OS consuming `/api/v1/` from
`lumina-w/luminaw-os-back`, built with React 19, TypeScript, Vite, Tailwind CSS
v4, and `@lumina-w/w-ui`.

## Task workflow

1. Read `CLAUDE.md`, `.claude/shared-git-flow.md`, and the target files.
2. Branch from `dev` using `<type>/<short-kebab-case-description>`.
3. Implement, then run `pnpm format:check`, `pnpm lint`, `pnpm typecheck`,
   `pnpm test`, and `pnpm build` in the dev image
   (`docker compose --env-file .env.local run --rm web <command>`).
4. Commit using Conventional Commits with a mandatory scope (<= 72 chars, no
   em dashes), push the task branch, and open a PR against `dev`.

## Rules

1. English in all code, comments, commits, PRs, and docs; user-facing UI strings
   must be translated in both `en` and `es` (`src/i18n/translations.ts`).
2. Never use em dashes (U+2014).
3. `@lumina-w/w-ui` is the sole source of truth for components, styles, tokens,
   variables, icons, fonts, and brand assets. Never create local substitutes,
   visual overrides, or hardcoded design values. Add missing design primitives
   upstream in WUI. The app owns layout composition, routes, and translations.
4. Keep session cookies HttpOnly; always fetch CSRF from `/api/v1/auth/csrf/`
   and send `X-CSRFToken` on mutating requests. Never store auth tokens in
   `localStorage` or `sessionStorage`.
5. Never push directly to `dev`, `stg`, or `main`, never merge PRs manually,
   and never force push. Full flow: `.claude/shared-git-flow.md`.
