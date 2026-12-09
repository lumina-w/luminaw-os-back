# Roadmap

Open work in `luminaw-os-front`, as of 2026-12-07. Each item says what is missing and who it waits on. Backend work lives in the same path of `luminaw-os-back` (`docs/roadmap.md`). Remove an item when it closes; the history stays in git and the pull requests.

## Contents

<!-- toc -->
- [Promotion to production](#promotion-to-production)
- [Waiting on the owner's review](#waiting-on-the-owners-review)
- [Offline](#offline)
- [API errors](#api-errors)
- [UI rules](#ui-rules)
- [Brand icons](#brand-icons)
- [Virtual office and agents](#virtual-office-and-agents)
- [WhatsApp](#whatsapp)
- [Notifications](#notifications)
- [Engineering standards adoption (audit 2026-12-07)](#engineering-standards-adoption-audit-2026-12-07)
  - [2. Enforcement layers](#2-enforcement-layers)
  - [3. Path standard](#3-path-standard)
  - [4. Pull request flow into dev](#4-pull-request-flow-into-dev)
  - [5. Promotion and release](#5-promotion-and-release)
  - [6. Delivery](#6-delivery)
  - [8. AI agents](#8-ai-agents)
  - [Documentation standard](#documentation-standard)
  - [Security testing](#security-testing)
<!-- tocstop -->

## Promotion to production

- [ ] #157 (`dev -> stg`), then the `stg -> main` pull request. Waits on: CI and the owner, who merges `stg -> main` by hand.

## Waiting on the owner's review

- [ ] Code owner approval (they touch workflows): #155 (engineering-standards v1.12.0 baseline) and #158 (path standard).
- [ ] Major dependency updates Renovate does not merge by itself: jsdom 31 (#159), `@vitejs/plugin-react` 6 (#151), `@testing-library/jest-dom` 8 (#142), `@lumina-w/dev-standards` v1 and v0.36 (#147, #146), pnpm 12.26 (#132), and GitHub Actions majors that also need code owner approval: checkout 7 (#133), build-push 7 (#136), login 4 (#137), setup-buildx 4 (#141).

## Offline

- [ ] #104: about 35 screens do not refresh after a sync, and records created offline ignore list filters. Labelled for the dev agent.
- [ ] Real device test: install the app, work offline, reconnect and check the sync against the deployed backend. Waits on: a deploy and the owner.
- [ ] Toasts above dialogs, menus and tooltips: w-ui #59. When it is released, upgrade `@lumina-w/w-ui`. Waits on: w-ui CI.

## API errors

- [ ] #160: show the `detail` of every API error and react to `code` (`locked_out` with `Retry-After`, `too_large`, `server_error`), now that the backend answers every error as `{detail, code}` (luminaw-os-back #220). Waits on: Claude or the dev agent.

## UI rules

- [ ] Date picker: replace the 6 `<Input type="date">` (ProfileEditDialog, Leads, Marketing, Opportunities, Tasks) with the w-ui `DateInput` (already in w-ui 3.9.0, which this app uses). Waits on: Claude.
- [ ] Auth card width as a w-ui layout token instead of `calc(--w-layout-panel-narrow * 1.5)`. Waits on: Claude, in w-ui first.
- [ ] Rules sweep across the app, never touching `LoginPage.tsx` or `PasswordRecovery.tsx`: a placeholder in every input (about 177 `Field`s in 46 files, example text in English and Spanish), infinitive verbs on Spanish buttons (imperative in English), fields in two columns except on mobile, request results only as toasts (remove the error or success `Notice`s in dialogs and forms), passwords with `PasswordInput`. Waits on: the owner says when.

## Brand icons

- [ ] Upgrade `@lumina-w/w-ui` to the first release that carries the Lúmina W brand icons regenerated from the brand master (apple-touch 180, PWA 192 and 512, maskable 512 with the mark inside the safe zone, `favicon.ico` with 16, 32 and 48 px). 3.9.0 still ships a 16 px-only `favicon.ico`. Waits on: the w-ui release.
- [ ] Use `@lumina-w/w-ui/brands/lumina-w/favicon.ico` as the favicon in `src/main.tsx` instead of `icon-192.png`, and drop `type="image/png"` from `<link rel="icon">` in `index.html`. Waits on: Claude, together with the upgrade above.

## Virtual office and agents

- [ ] Show the reporting hierarchy (`reports_to`, already in `/api/v1/office/floor/` and `/api/v1/agents/`) in the virtual office and in AI agents. Waits on: Claude.

## WhatsApp

- [ ] Conversations screen (today only the API `/api/v1/whatsapp/conversations/`). Waits on: Claude.

## Notifications

- [ ] Bell in the navbar and the browser notification permission, once the backend notifications exist (luminaw-os-back `docs/roadmap.md`). Waits on: Claude.

## Engineering standards adoption (audit 2026-12-07)

Read-only audit of this repository against engineering-standards v1.14.1, taken on 2026-12-08 (UTC). Each item is a gap to close, normally through the repository's `Adopt engineering-standards` issue. Branch protection details (reviews, admins, push allowlist) could not be read and are not listed.

### 2. Enforcement layers

- [ ] `package.json` pins `@lumina-w/dev-standards` to `github:lumina-w/engineering-standards#v0.31.0`; Renovate PRs #146 and #147 BLOCKED. Devcontainer installer is current. Fix: update or remove the dependency.
- [ ] **Local git hooks of the owner's clone are dead links**: `.git/hooks/commit-msg`, `pre-commit`, `pre-merge-commit` and `pre-push` point to `~/Projects/luminaw/dev-standards/hooks/`, a folder that no longer exists, so none of them runs (found 2026-12-09). Reinstall them from the current engineering-standards hooks inside the dev container (`.devcontainer` installer), not by hand on the host. Depends on: Claude, on the owner's machine.

### 3. Path standard

- [ ] No `paths` caller; agent PR #158 open and BEHIND.

### 4. Pull request flow into dev

- [ ] `validate-pr-base.yml` missing `auto_merge_enabled`.
- [ ] `ci / gate` from local `product-ci.yml` (format, lint, typecheck, test, build inside the `dev` image) instead of `shared-ci-vite-react.yml` with `test-image-target`. Fix: call the shared workflow.
- [ ] gitleaks only on PR.
- [ ] No `update-behind-prs.yml`; evidence: PRs #158, #155, #131 are `BEHIND` and promotion PR #157 waited on a moved head.
- [ ] No Claude Code Review caller.

### 5. Promotion and release

- [ ] No `release.yml` / `shared-release-flow.yml`; no tags.

### 6. Delivery

- [ ] `cd.yml` local (build, Trivy, push, deploy) instead of `shared-cd-docker-publish.yml`; runs on push to `main` only (no staging for Lúmina OS, documented in the file header). `main` itself has no `cd.yml` yet (promotion lag).

### 8. AI agents

- [ ] Adoption issue #145: 8 sections pending; agent PRs #123 (v1.6.0, DIRTY), #131 (v1.9.0, BEHIND), #155 (v1.12.0 baseline, BEHIND) unmerged since 2026-12-07 17:15 UTC.

### Documentation standard

- [ ] Missing required files: `SECURITY.md`, `LICENSE`, `CHANGELOG.md`, `docs/architecture.md` (`docs_check.py`). Fix: add from `templates/docs/`.
- [ ] `README.md` line 3 does not repeat the GitHub description; sections (`Stack`, `Local development`, `CI`, `Deployment`, `Scripts`) miss Contents, badges, Overview, Environments, Getting started, Documentation, Contributing, Security, License.
- [ ] Table of contents missing in `README.md`, `AGENTS.md`, `CLAUDE.md`, `.claude/CHECKPOINT.md`.
- [ ] `AGENTS.md` lacks the template sections (has Scope, Task workflow, Rules); `CLAUDE.md` holds Commands, Architecture, Deployment, Conventions, names the copy `v1.4.0` (line 9) and does not import `@.agents/agent-standard.md`.
- [ ] No `shared-docs-check.yml` caller.

### Security testing

- [ ] No DAST.
