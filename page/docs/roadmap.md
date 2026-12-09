# Roadmap

Pending work on this repository. Each item says what is missing and who it depends on; a closed item is deleted (its history stays in git and the pull requests).

## Contents

<!-- toc -->

- [Copy against code](#copy-against-code)
- [Legal pages (decision, needs legal review)](#legal-pages-decision-needs-legal-review)
- [Contact flow](#contact-flow)
- [Tooling](#tooling)
- [Security and SEO](#security-and-seo)
- [Code](#code)
- [Engineering standards adoption (audit 2026-12-07)](#engineering-standards-adoption-audit-2026-12-07)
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

## Copy against code

Items marked "decision" need the owner (product or legal) before any code changes.

- [ ] Decision: the contact step says "Recibes confirmación inmediata por correo" (es) and "immediate confirmation by email" (en), but the form only posts the lead to Lúmina W OS and nothing in this repo sends the lead an email. Either have Lúmina W OS send the confirmation, or change the copy in `src/i18n/es.ts` and `src/i18n/en.ts`.
- [ ] Decision: the SaaS process promises support "8x5, 12x6 o 24x7. SLA explícito" and "disponibilidad garantizada con SLA explícito", while the Terms say the provider does not guarantee 24/7 availability and that SaaS has its own terms, which are not in this repository.
- [ ] Decision: product status. TerraCore and OKroot are `live` in the dictionaries with the label "Preventa activa", the Fork says TerraCore "ya existe. Úsalo desde hoy", and the FAQ says "estamos en preventa". Pick one wording per product.
- [ ] Decision: the retainer price, weekly hours, extra hours and cancellation terms are in the Terms and in `public/llms.txt` but not on the landing. Decide if the landing should show them.
- [ ] Align `public/llms.txt` with the landing: it lists three phases (Discovery, Build, Launch) while the landing has four (Discovery, Design and build, Launch, Operate), and its stack line (Django, AWS, Railway) is not backed by this repository.

## Legal pages (decision, needs legal review)

- [ ] The Cookies policy lists technical cookies for session, remembering the decision and CSRF protection. The site sets no cookies: the decision is in `localStorage` (`lw_cookies`).
- [ ] The Cookies policy mentions IP anonymization and limited retention for Analytics. `src/scripts/cookies.ts` applies none of those settings.
- [ ] The Privacy page lists the IP address as collected technical data. The form stores no IP.
- [ ] The Privacy page lists retention periods (24 months for leads that do not convert, and others) that nothing in this repo enforces; leads are stored by Lúmina W OS, so retention has to be enforced there.
- [ ] The processors list names AWS, Google Cloud, Cloudflare and Railway. The code uses Vercel, Cloudflare Turnstile, Lúmina W OS (leads), Google Analytics and Fontshare. Fontshare should be named.
- [ ] Remove the stray em dashes and en dashes from `terms.astro` and `privacy.astro` (project rule: no dashes in UI copy).

## Contact flow

- [ ] Production variables: load `PUBLIC_LEAD_API_URL`, `PUBLIC_LEAD_SITE_ORIGIN`, `PUBLIC_TURNSTILE_SITE_KEY` and `PUBLIC_TURNSTILE_SCRIPT_URL` in the Vercel production environment and allow the site origin in the Lúmina W OS lead endpoint; without them the form stays disabled in production (`Contact.astro`). Not verified whether this is done. Depends on: the owner.
- [ ] Decision: whether repeated leads (same email) are stored. Since #42 this is decided by Lúmina W OS, not by this repository.
- [ ] `en/contact.astro` and `contacto.astro` hardcode the page title and description; move them into the dictionaries.
- [ ] Decide whether to rewrite or delete `supabase/leads.sql`: since #42 no code in this repository uses it. If kept, update it to match the live `public.leads` schema. On 2026-11-08 the migration `wavival_quote_leads` (source: wavival.dev, `supabase/migrations/20261108120000_wavival_quote_leads.sql`) was applied to the shared Supabase project `db-luminaw-terracore-okroot-pages`, so the copy in this repo no longer describes the real table. What changed:
  - `leads_product_check` now accepts `'terracore'`, `'okroot'`, `'luminaw'` and `'wavival'`.
  - The `leads_product_email_key` constraint (UNIQUE on `product, email`) was replaced by the partial unique index `leads_product_email_unique_idx` on `(product, email) where product <> 'wavival'`. Nothing changes for this product: a repeated email still returns 409 from the Postgres error code `23505`.
  - New columns: `services text[]`, `country text` (check: ISO-2 code), `geo_country text`, `budget_range text`, `currency text` (check: `COP` or `USD`), `how_found text`, `preferred_channel text`, `timeline text`, `status text not null default 'new'` (check: `new`, `contacted`, `qualified`, `proposal`, `won`, `lost`), `contacted_at timestamptz`, `notes text`.
  - New indexes: `leads_product_created_at_idx` and `leads_product_status_idx`.
  - RLS stays enabled with no policies, and the grants to `anon` and `authenticated` stay revoked.
  - The file is byte-identical in terracore-page, okroot-page and luminaw-page, so rewrite or delete the three copies in the same task. No change to the form code.

## Tooling

- [ ] ESLint 10 only reads flat config; `.eslintrc.mjs` is the legacy name, and there is no `lint` script or CI step. Migrate to `eslint.config.mjs` and add `npm run lint` to `ci.yml`.
- [ ] No test runner. Vitest with Astro's container API is the natural fit when the surface grows.
- [ ] Store a Lighthouse run (or add it to CI). The target of 95 is documented but no score is measured.
- [ ] `vercel.json` has a 30-day cache rule for `/videos`; there is no `/videos` directory.
- [ ] `og-image.png` is declared 1200 by 800; the Open Graph size is 1200 by 630.

## Security and SEO

- [ ] No Content-Security-Policy. Add it to `vercel.json` once the allowlists for Fontshare, Google Analytics, Cloudflare Turnstile and the Lúmina W OS lead API are settled.
- [ ] Verification IDs for Google Search Console and Bing Webmaster are placeholders in `Layout.astro`.
- [ ] `twitter:site` is the author's personal handle (`@wavival0`), not the company's.
- [ ] Hreflang covers `es-CO`, `en` and `x-default`; add pairs if other markets open.

## Code

- [ ] React is a dependency (`@astrojs/react`, `react`, `react-dom`) but `react()` is not registered and nothing renders React. Drop the packages or register the integration when the first island appears.
- [ ] `global.css` still has `box-shadow` on a few focus rings and states (the rule says no shadows). Decide whether the rule or the code changes.

## Engineering standards adoption (audit 2026-12-07)

Read-only audit of this repository against engineering-standards v1.14.1, taken on 2026-12-08 (UTC). Each item is a gap to close, normally through the repository's `Adopt engineering-standards` issue. Branch protection details (reviews, admins, push allowlist) could not be read and are not listed.

### 2. Enforcement layers

- [ ] Layer 1 not installable: root `package.json` has no `@lumina-w/dev-standards` dependency and there is no `.devcontainer/install-standards.sh`. Fix: add the dependency or the devcontainer installer.

### 3. Path standard

- [ ] ESLint (`.eslintrc.mjs`) has no `no-restricted-imports` rule and `package.json` has no `lint` script.

### 4. Pull request flow into dev

- [ ] `pr-title.yml` and `commit-lint.yml` pass `dev-standards-ref: v0.6.0`, whose `rules/commit-format.env` lacks the `release` scope (present since v0.31.0), so a `chore(release): vX.Y.Z` PR from the release flow would fail pr-title. Fix: point to a current tag.
- [ ] `validate-pr-base.yml` missing `auto_merge_enabled`.
- [ ] CI is local (`ci.yml` job `Format & build`: `npm ci`, `format:check`, `build` on the host); no lint, no tests, not `shared-ci-astro.yml`, not in a `dev` image.
- [ ] gitleaks only on PR.
- [ ] Claude Code Review fails on bot-opened PRs: 6/6 failures on head `dev`; it blocks promotion.

### 5. Promotion and release

- [ ] No release flow; no tags.

### 7. Container dependencies

- [ ] No `Dockerfile` (`dev`/`build`/`runtime`), no `.dockerignore`, no devcontainer; lockfile is `package-lock.json` (standard: `pnpm-lock.yaml`); Vercel builds itself instead of `vercel deploy --prebuilt` from the `build` stage (container standard rule 7).

### 8. AI agents

- [ ] Adoption issue #129: 8 sections pending, no agent PR in flight.
- [ ] Dev agent fix mode: `claude.yml` does not listen to `workflow_run`, so the agent never reacts to a failed `CI` run even though the repository has one.

### 10. Environment and API reference

- [ ] Local port 4320 and hostname `page.luminaw.localhost` not configured: `astro.config.mjs` sets no `server.port`, so `astro dev` uses 4321 (reserved for `mikairo-page` in `rules/environments.json`).

### Documentation standard

- [ ] `LICENSE` missing (README line 260 links `./LICENSE`, broken).
- [ ] TOC out of date in `SECURITY.md`, missing in `.claude/CHECKPOINT.md`.
- [ ] `README.md` title and description OK, but sections differ from the template: no badges, Overview, Environments, Getting started, Documentation; extra Troubleshooting/Roadmap/Contact.
- [ ] No `shared-docs-check.yml` caller; `docs_check.py` 8 errors (5 from `.agents/`, LICENSE, broken link, `lint` script in `docs/roadmap.md`).

### Security testing

- [ ] No DAST passive baseline after deploy and weekly against `https://luminaw.co`.

### React design system

- [ ] No `@lumina-w/w-ui` dependency or import; own `src/styles/global.css` (4238 lines). Fix: build the page from w-ui, installed from the public npm registry (`registry.npmjs.org`, w-ui 3.x), not from GitHub Packages, so no `.npmrc` scope or `NPM_PACKAGES_TOKEN` is needed.
