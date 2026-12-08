# Lúmina W internal documentation

Internal company documentation of Lúmina W (business model, commercial, brand, product, roadmap,
status, git flow, dev agent and the map of organization secrets), moved verbatim (Spanish, as
written) from the public `lumina-w/luminaw-docs` repository on 2026-12-04. `luminaw-docs` now only
holds public documentation.

- Files follow `<type>-YYYY-MM-DD.md`, one current file per type.
- `business-model-*.md` is protected: edit it only on an explicit decision by the owner.
- `secrets-organizacion-*.md` names secrets and where they are used; it must never contain a
  value.
- `infrastructure-*.md` is the state of the servers, firewalls, tunnel, backups and their keys
  (where each key lives, never its value). Edited by hand; the sync does not build it.
- `docs-sync.config.yml` drives the daily docs sync (`.github/workflows/docs-sync.yml`, calling
  `lumina-w/agents` `docs-sync.yml`), which opens a PR against `dev` that merges itself. It reads
  the `dev` branch of the source repos (and `agents` on `main`) and updates the code-driven docs; `changelog` and
  `checkpoint` are built by a script. These files are also edited by hand: the sync keeps text the
  code does not contradict and never changes `[DECISIÓN]` lines, prices or editorial rules.
  `commercial` is bounded (only features per plan, limits, verified URLs and code contradictions
  change); protected docs are never edited, only reported.
- Product documentation is in `/docs/products/<product>/`.
