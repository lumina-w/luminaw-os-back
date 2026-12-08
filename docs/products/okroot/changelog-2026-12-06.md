# OKroot - Changelog

> Última actualización: 2026-12-06
> Generado por el sync desde `git log` de la rama de cada repo fuente.

## 2026-12-06

| Repo | PR | Cambio |
|---|---|---|
| okroot-back | - | Primer sync: estado base en `bebc428` |
| okroot-front | - | Primer sync: estado base en `d8e6a7d` |
| okroot-page | - | Primer sync: estado base en `1027c04` |

## 2026-11-28

| Repo | PR | Cambio |
|---|---|---|
| okroot-back | - | feat(api): add avatar/birth_date profile updates, change password, scan details, and recipe roadmap |
| okroot-back | - | fix(api): annotate free_monthly_scan_limit return type as int |
| okroot-back | - | ci(deploy): deploy on push through a dedicated okroot vps runner |
| okroot-back | - | feat(billing): retire mercadopago and keep stripe as the only provider |
| okroot-back | - | chore(deploy): make mercadopago optional in production validation |
| okroot-back | - | ci(deploy): build images on the terracore-vps runner |
| okroot-back | - | ci(deploy): read deploy settings from per-branch repo variables |
| okroot-back | - | ci(deploy): reuse the terracore-vps runner for front deploys |
| okroot-back | - | ci(deploy): deploy front digests from a runner on the okroot vps |
| okroot-back | - | ci(ci): run the remaining non-docker jobs on the vps runner |
| okroot-back | - | docs(docs): update readme features and regenerate api schema |
| okroot-back | - | feat(billing): renew stripe pro on paid invoices |
| okroot-back | - | feat(auth): add account deletion with grace period |
| okroot-back | - | feat(auth): add apple sign-in and native app support |
| okroot-back | - | fix(api): switch the scanner to an available claude model |
| okroot-back | - | 1 actualizaciones de dependencias |
| okroot-front | - | feat(ui): polish profile, global brand loader, avoid-foods list, and error handling |
| okroot-front | - | refactor(ui): organize shared/ui into atomic design and unify design tokens |
| okroot-front | - | fix(shopping): align shopping list API with bought field and idempotency key |
| okroot-front | - | ci(deploy): deploy on push through a dedicated okroot vps runner |
| okroot-front | - | feat(billing): drop the mercadopago checkout and keep stripe only |
| okroot-front | - | ci(deploy): build images on the terracore-vps runner |
| okroot-front | - | ci(deploy): read front build vars from per-branch repo variables |
| okroot-front | - | ci(deploy): read front build vars from the staging and production envs |
| okroot-front | - | ci(ci): run the remaining non-docker jobs on the vps runner |
| okroot-front | - | docs(docs): list native app gaps in readme |
| okroot-front | - | feat(auth): add account deletion and mandatory password step |
| okroot-front | - | feat(core): wrap the pwa as a native app with capacitor |
| okroot-page | - | docs(recipes): document unified recipe source of truth |
| okroot-page | - | fix(ui): cache-bust profile photo and favicons, add banner asset |

## 2026-11-10

| Repo | PR | Cambio |
|---|---|---|
| okroot-back | #60 | docs(docs): sync shared git flow text from dev-standards 0.6.2 |
| okroot-front | #69 | docs(docs): sync shared git flow text from dev-standards 0.6.2 |
| okroot-page | #46 | docs(docs): sync shared git flow text from dev-standards 0.6.2 |
| okroot-page | #45 | docs(docs): add pending task to sync leads.sql with live schema |

## 2026-10-11

| Repo | PR | Cambio |
|---|---|---|
| okroot-back | #55 | chore(config): fix CLAUDE.md marker, bump dev-standards-ref to v0.6.0 |
| okroot-back | - | fix(api): parse stripe webhook events into plain dicts |
| okroot-back | #53 | feat(config): adopt dev-standards commitlint, add gitleaks |
| okroot-back | #52 | fix(deploy): connect isolated staging stack to edge proxy |
| okroot-back | #50 | feat(core): complete product and deployment readiness |
| okroot-front | #68 | fix(ui): show the monthly scan limit in the plan fallbacks |
| okroot-front | #63 | ci(deps): bump dev-standards-ref to v0.6.0 |
| okroot-front | #61 | feat(ui): show bottom nav on every signed-in screen except profile |
| okroot-front | #57 | feat(ui): migrate ui to design system v2 |
| okroot-front | #56 | feat(config): adopt dev-standards commitlint, add gitleaks |
| okroot-front | #53 | ci(ci): run automerge/cleanup/promote on the ephemeral runner |
| okroot-front | #51 | feat(ui): complete product and deployment readiness |
| okroot-page | #44 | fix(ui): align landing pricing with the product plans |
| okroot-page | #42 | ci(deps): bump dev-standards-ref to v0.6.0 |
| okroot-page | #40 | feat(config): adopt dev-standards commitlint, add gitleaks |

## 2026-09-25

| Repo | PR | Cambio |
|---|---|---|
| okroot-back | #48 | ci(ci): run the gh-based workflows on the ephemeral lumina-w runner |
| okroot-back | #47 | ci(ci): run ci jobs on the ephemeral lumina-w runner |
| okroot-back | #46 | ci(ci): call shared CI/CD workflows from lumina-w/agents |
| okroot-front | #49 | ci(ci): run ci jobs on the ephemeral lumina-w runner |
| okroot-front | #48 | ci(ci): call shared CI/CD workflows from lumina-w/agents |
| okroot-page | #36 | ci(ci): run the gh-based workflows on the ephemeral lumina-w runner |
| okroot-page | #35 | ci(ci): run ci jobs on the ephemeral lumina-w runner |
| okroot-page | #34 | feat(api): migrate leads to shared database |
| okroot-page | #33 | ci(ci): call shared CI/CD workflows from lumina-w/agents |
| okroot-page | - | 1 actualizaciones de dependencias |

## 2026-09-23

| Repo | PR | Cambio |
|---|---|---|
| okroot-back | - | Primer sync: estado base en `9b9f4ee` |
| okroot-front | - | Primer sync: estado base en `5349806` |
| okroot-page | - | Primer sync: estado base en `5c961c8` |

