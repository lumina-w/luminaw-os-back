# Lúmina W monorepo inventory

Record of the migration of the Lúmina W repositories into this one, branch
`chore/monorepo-migration` (monorepo standard, engineering-standards
`docs/engineering-standard/monorepo-standard.md`). It lists what was imported,
from which commit, and what is left for the owner at cutover.

## Components

| Folder | Source repository | Ref | Imported commit | History kept |
| --- | --- | --- | --- | --- |
| `api/` | `lumina-w/luminaw-os-back` (this repo) | `dev` | `b722f3b` | full |
| `web/` | `lumina-w/luminaw-os-front` | `dev` | `c7eede3` | 665 commits, all since 2026-11-12 |
| `ui/` | `lumina-w/w-ui` | `main` (`v3.10.0`) | `a0f9c61` | 623 commits since 2026-11-12 |
| `page/` | `lumina-w/luminaw-page` | `dev` | `dcd2941` | 591 commits since 2026-11-12 |
| `docs/` | `lumina-w/luminaw-docs` | `dev` | `cca1768` | 552 commits since 2026-11-12 |
| `blog/` | `lumina-w/blog-w` | `dev` | `1d6d58e` | 635 commits since 2026-11-12 |

Each import grafted away the parents older than 2026-11-12, rewrote the
history under its folder with `git filter-repo --to-subdirectory-filter` and
merged it with `--allow-unrelated-histories`; the folder's tree is identical
to the imported commit's tree. gitleaks found no leak in any imported history.

The source repositories keep receiving work until cutover. Before the single
PR, each folder is re-synced with the commits that landed after its imported
commit, with the same recipe applied to the delta.

## What changed per component

- `ui/`: package renamed `@lumina-w/w-ui` to `@luminaw/ui`, version `3.10.0`,
  `private`; semantic-release and the npm publish are gone. `.github/workflows/release.yml`
  releases every component with `<name>-vX.Y.Z` tags; each `ui` release
  attaches `luminaw-ui-X.Y.Z.tgz` (for wavival-os and wavival.dev) and the
  Storybook. Storybook is `pnpm --filter @luminaw/ui run dev`.
- `web/`: consumes `@luminaw/ui` as `workspace:^3.10.0` (it was on w-ui
  `3.9.0` from GitHub Packages, so the `npm_token` build secret is gone). Its
  image builds from the root context (`web/Dockerfile`,
  `web/Dockerfile.dockerignore`).
- `page/`, `blog/`: npm to the root pnpm workspace. blog never used w-ui on
  `dev`. Both declare `npx turbo-ignore` in `vercel.json`.
- `docs/`: only the public site remains; its roadmap is
  `api/docs/docs-site-roadmap.md`.

## Images and deploy

- CD (`.github/workflows/cd.yml`) builds `ghcr.io/lumina-w/luminaw-api`
  (stg and main) and `ghcr.io/lumina-w/luminaw-web` (main only), each only
  when its folders change, and deploys them by digest through
  `/usr/local/sbin/luminaw-os-deploy` on the `lumina-os-vps` runner.
- The old images `ghcr.io/lumina-w/luminaw-os-back` and
  `ghcr.io/lumina-w/luminaw-os-front` stay in GHCR for rollback: set
  `API_IMAGE_REPOSITORY` or `WEB_IMAGE_REPOSITORY` in the VPS environment to
  point `deploy/app` or `deploy/front` back at them.
- The new GHCR packages must grant this repository write access the first
  time CD pushes them (owner action below).

## Secrets and variables

Secrets and variables of the imported repositories that CI or CD of this one
now needs: none beyond what this repository already has. web lost its
GitHub Packages token; page, docs and blog deploy on Vercel, whose
environment variables stay in each Vercel project.

## Baseline tags

Not created yet; the owner creates them on the merge commit once the PR
lands on `main`: `api-v<api/pyproject.toml version>`, `web-v<web version>`,
`ui-v3.10.0`, `page-v<page version>`, `blog-v<blog version>`.

## Owner actions at cutover

1. Promote every source repository `stg` to `main`, or accept that the
   imported `dev` tips ship together with this PR.
2. Re-sync the imported folders (above), then open the single PR.
3. Branch protection: make `gate` (`ci.yml`) the only required check.
4. Rename the repository to `luminaw` (`lumina-w/luminaw-os-back` redirects).
5. GHCR: give this repository write access to `luminaw-api` and
   `luminaw-web`.
6. Vercel: point the page, docs and blog projects at this repository, with
   root directories `page`, `docs` and `blog`.
7. Push the baseline tags on the merge commit in `main` so the release
   flow counts from them.
8. Close the open PRs of the source repositories (re-opening what is still
   wanted here), archive them, and `npm deprecate @lumina-w/w-ui` pointing at
   the release tarball.
