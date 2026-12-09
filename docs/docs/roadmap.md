# Roadmap

Pending work on this repository. Each item says what is missing and who it
depends on; a closed item is deleted (its history stays in git and the pull
requests).

## Contents

<!-- toc -->
- [Documentation site](#documentation-site)
- [Engineering standards adoption (audit 2026-12-07)](#engineering-standards-adoption-audit-2026-12-07)
  - [1. Agent and git flow text](#1-agent-and-git-flow-text)
  - [2. Enforcement layers](#2-enforcement-layers)
  - [4. Pull request flow into dev](#4-pull-request-flow-into-dev)
  - [5. Promotion and release](#5-promotion-and-release)
  - [8. AI agents](#8-ai-agents)
  - [Documentation standard](#documentation-standard)
<!-- tocstop -->

## Documentation site

`docs.luminaw.co` does not exist yet: no site, no Vercel project, no DNS
record. Decided on 2026-12-07: the collaborator pages (`/standards`,
`/agents`, `/coding-config` and `/organization`) live on this site, written by
engineering-standards as public summaries.

- Missing: create the site from `templates/astro-documentation` in
  engineering-standards, built with `@lumina-w/w-ui`; deploy it on Vercel.
- Depends on: the owner, who asked (2026-12-07) to finish the standards
  adoption audit of every repository first, and who creates the DNS record in
  Cloudflare.

## Engineering standards adoption (audit 2026-12-07)

Read-only audit of this repository against engineering-standards v1.14.1, taken on 2026-12-08 (UTC). Each item is a gap to close, normally through the repository's `Adopt engineering-standards` issue. Branch protection details (reviews, admins, push allowlist) could not be read and are not listed.

### 1. Agent and git flow text

- [ ] `.claude/shared-git-flow.md` missing (the agent standard requires it in docs flow repos too).
- [ ] `CLAUDE.md` (5 lines) imports `@AGENTS.md` and `@.agents/agent-standard.md` but not `@.claude/shared-git-flow.md`.

### 2. Enforcement layers

- [ ] Layer 1 not installable: no `package.json`, no `.devcontainer/install-standards.sh`.

### 4. Pull request flow into dev

- [ ] `dev-standards-ref: v0.6.0` in pr-title/commitlint (no `release` scope).
- [ ] `validate-pr-base.yml` missing `auto_merge_enabled`.
- [ ] gitleaks only on PR.

### 5. Promotion and release

- [ ] No release flow.

### 8. AI agents

- [ ] Adoption issue #87: 8 sections pending; agent PR #81 (v1.9.0) is a draft since 2026-12-07 17:43 UTC.

### Documentation standard

- [ ] Missing required files: `SECURITY.md`, `LICENSE`, `CHANGELOG.md`.
- [ ] `README.md` (11 lines) opens `# luminaw-docs`, not `# Lúmina W Docs`, and does not repeat the description; no template sections.
- [ ] `AGENTS.md` (19 lines) lacks the template sections and its TOC; `.claude/CHECKPOINT.md` lacks a TOC.
- [ ] `CONTRIBUTING.md` lacks the template sections Setup, Checks a pull request needs, Review ("Branches and commits" identical: OK).
- [ ] No `shared-docs-check.yml` caller; `docs_check.py` 10 errors.
