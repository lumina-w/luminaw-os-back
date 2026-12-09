# Roadmap

Pending work on this repository. Each item says what is missing and who it depends on; a closed item is deleted (its history stays in git and the pull requests).

## Contents

<!-- toc -->
- [Needs the owner](#needs-the-owner)
- [Production launch](#production-launch)
- [Development](#development)
- [Phase 3: Automation (target Q1 2027)](#phase-3-automation-target-q1-2027)
- [Phase 4: Monetization (optional, Q2 2027 onwards)](#phase-4-monetization-optional-q2-2027-onwards)
- [Backlog](#backlog)
- [Risks](#risks)
- [Metrics to follow](#metrics-to-follow)
- [Engineering standards adoption (audit 2026-12-07)](#engineering-standards-adoption-audit-2026-12-07)
  - [1. Agent and git flow text](#1-agent-and-git-flow-text)
  - [2. Enforcement layers](#2-enforcement-layers)
  - [3. Path standard](#3-path-standard)
  - [4. Pull request flow into dev](#4-pull-request-flow-into-dev)
  - [5. Promotion and release](#5-promotion-and-release)
  - [7. Container dependencies](#7-container-dependencies)
  - [8. AI agents](#8-ai-agents)
  - [10. Environment and API reference](#10-environment-and-api-reference)
  - [Documentation standard](#documentation-standard)
  - [Security testing](#security-testing)
  - [React design system](#react-design-system)
<!-- tocstop -->

## Needs the owner

Decisions or content only the owner can provide.

- [ ] Legal review of the privacy policy and the terms. Also align the legal text with the code: the privacy policy does not mention the `lang` cookie (kept one year, independent of consent), calls "role" the field that the schema names `headline`, and does not say how long the IP is kept (stored in `RateLimit.key`, purged probabilistically one day after the window expires).
- [ ] Decide the contrast changes that alter the design ([`ACCESSIBILITY.md`](ACCESSIBILITY.md)).
- [ ] Define the database backup procedure (depends on the Supabase plan).
- [ ] Decide whether the blog becomes a PWA. Today it has no manifest, service worker or offline use, and the wavival.dev portfolio no longer presents it as a PWA. The CSP already allows `manifest-src` and `worker-src` with nothing using them.
- [ ] Products page: the copy says TerraCore and OKroot "work offline" and that OKroot needs no sign-up. Verify it against each product's code before keeping it (the OKroot scanner needs a server, see `okroot-docs`).

## Production launch

The checklist in [`DEPLOY.md`](DEPLOY.md) is still unchecked in the repository; whether any of it was done is not verified. Depends on the owner (Vercel, OAuth providers, Brevo, Supabase).

- [ ] Back up the database before promoting a migration that drops or recreates data.
- [ ] Required Vercel variables: `DATABASE_URL`, `DIRECT_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `ADMIN_EMAIL`.
- [ ] Register the Google, GitHub and LinkedIn OAuth apps with their production callback.
- [ ] Brevo: `BREVO_API_KEY`, verified sender domain and one newsletter list per language (`BREVO_NEWSLETTER_LIST_ID`, `BREVO_NEWSLETTER_LIST_ID_EN`). Without the key, password sign-up fails in production on purpose.
- [ ] Supabase Storage: public bucket (`blog-lumina` or `SUPABASE_STORAGE_BUCKET`), `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] Optional: `ANTHROPIC_API_KEY` and the analytics ids.
- [ ] Sign in to the admin account (the importer creates it for `ADMIN_EMAIL`), deploy and walk the flows on the real site.

## Development

- [ ] Related posts by tags (today the post page shows posts of the same category).
- [ ] Delete one's own account and change the email from `/me`.
- [ ] Report a comment.
- [ ] Delete the previous Storage file when an image is replaced.
- [ ] Self-host the Fontshare fonts.
- [ ] Error monitoring.
- [ ] Performance baseline (enable `NEXT_PUBLIC_VERCEL_ANALYTICS` and Web Analytics in Vercel).
- [ ] Automated end-to-end test in CI (run by hand today, see [`TESTING.md`](TESTING.md)).
- [ ] Accepted or pending security risks ([`SECURITY.md`](SECURITY.md)).
- [ ] Create an "About" page (today there is only the author card on each article and the products page).
- [ ] Remove `manifest-src` and `worker-src` from the CSP if the blog will not be a PWA, or add the manifest and service worker if it will.
- [ ] Say in [`ENVIRONMENT.md`](ENVIRONMENT.md) that `playwright-core` is not a project dependency of the cover generator.

## Phase 3: Automation (target Q1 2027)

Goal: reduce the friction of publishing, two posts a week with little effort.

- [ ] Draft generation with the Claude API and n8n.
- [ ] Scheduled publishing with n8n.
- [ ] Sharing to social networks (X, LinkedIn) with n8n and Brevo.
- [ ] Analytics panel with Vercel Analytics and own data.

## Phase 4: Monetization (optional, Q2 2027 onwards)

Possible models: sponsorship and paid tiers, affiliate links, a consulting offer and perks for supporters. Decided when TerraCore has customers.

## Backlog

- [ ] Dark mode.
- [ ] Votes on comments.
- [ ] Hashtags.
- [ ] `@` mentions in comments.
- [ ] Post series or chapters.
- [ ] Polls in posts.
- [ ] Embedded videos (YouTube, Loom). Own videos (`<video>`) already work.

## Risks

- **Low participation after launch** (high impact): seed content and look for community.
- **Spam or toxicity in comments** (medium impact): only signed-in accounts comment; there is automatic hold, the admin queue and rate limits.
- **Supabase capacity** (low impact): watch usage and upgrade the plan if needed.
- **OAuth problems, such as token rotation** (medium impact): test regularly. Only emails verified by the provider are accepted, which is what makes `allowDangerousEmailAccountLinking` safe.

## Metrics to follow

- Weekly active users.
- Posts published per month.
- Comments per post.
- Newsletter subscriptions.
- Email delivery (Brevo).
- Page speed (Vercel Analytics).
- 30-day retention.

## Engineering standards adoption (audit 2026-12-07)

Read-only audit of this repository against engineering-standards v1.14.1, taken on 2026-12-08 (UTC). Each item is a gap to close, normally through the repository's `Adopt engineering-standards` issue. Branch protection details (reviews, admins, push allowlist) could not be read and are not listed.

### 1. Agent and git flow text

- [ ] `CLAUDE.md` imports `@.agents/agent-standard.md` (line 10) and the git flow (line 55) but not `@AGENTS.md`.

### 2. Enforcement layers

- [ ] Layer 1 not installable: no `@lumina-w/dev-standards` in `package.json`, no devcontainer installer.

### 3. Path standard

- [ ] `eslint.config.mjs` has no `no-restricted-imports` rule.

### 4. Pull request flow into dev

- [ ] `dev-standards-ref: v0.6.0` (no `release` scope).
- [ ] `validate-pr-base.yml` missing `auto_merge_enabled`.
- [ ] CI local on the host (`Lint & build`: lint, test, build with Node 20 hard-coded), not inside a `dev` image (no Dockerfile).
- [ ] gitleaks only on PR.
- [ ] Claude Code Review fails on bot PRs: 7/7 failures on head `dev`; promotion PR #181 BLOCKED.

### 5. Promotion and release

- [ ] `release.yml` is the legacy manual `shared-release.yml` (`workflow_dispatch`, `changelog-path: docs/CHANGELOG.md`); 1.12.0 asks to replace it with `shared-release-flow.yml` on push to `stg`/`main`. Only tag `v1.0.0`.

### 7. Container dependencies

- [ ] No `Dockerfile`, `.dockerignore` or devcontainer; `package-lock.json` instead of `pnpm-lock.yaml`; Vercel builds itself (`vercel-build` script) instead of `--prebuilt` from a `build` stage.

### 8. AI agents

- [ ] Adoption issue #171: 8 sections pending, no agent PR in flight.

### 10. Environment and API reference

- [ ] `.env.local.example` instead of the required `.env.example`. Port 3000 (default `next dev`) OK.
- [ ] API reference: `/api/openapi.json` served with access control (`src/app/api/openapi.json/route.ts`, `src/lib/openapi/access.ts`) but the document is built in `src/lib/openapi/document.ts`; no committed `openapi.yaml` (standard section 6).

### Documentation standard

- [ ] Missing required files: `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md` (exists only as `docs/CHANGELOG.md`), `LICENSE`.
- [ ] `README.md` opens `# Blog W` (expected `# Lúmina W Blog`) and does not repeat the description; sections do not follow the template.
- [ ] `README.md`, `AGENTS.md` and `CLAUDE.md` are in Spanish (standard: English); `AGENTS.md` lacks the template sections; `CLAUDE.md` (179 lines) holds commands, deploy and process.
- [ ] Table of contents missing in 38 files (`README.md`, `AGENTS.md`, `CLAUDE.md`, `DESIGN.md`, all `docs/*.md` (including `docs/roadmap.md`), 20 posts under `content/posts/`; posts may deserve an `exclude`).
- [ ] No `shared-docs-check.yml` caller; `docs_check.py` 67 errors.

### Security testing

- [ ] No DAST passive baseline against `https://blog.luminaw.co`.

### React design system

- [ ] No `@lumina-w/w-ui`; own `src/styles/globals.css` (1906 lines). Fix: build the blog from w-ui, installed from the public npm registry (`registry.npmjs.org`, w-ui 3.x), not from GitHub Packages, so no `.npmrc` scope or `NPM_PACKAGES_TOKEN` is needed.
