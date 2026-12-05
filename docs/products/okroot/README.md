# OKroot internal documentation

Internal, commercial and product-level documentation for OKroot, moved verbatim (Spanish, as
written) from the public `lumina-w/okroot-docs` repository on 2026-12-04. `okroot-docs` now only
holds public customer documentation.

- Files follow `<type>-YYYY-MM-DD.md`, one current file per type.
- `decisions-*.md` holds the founder's pending decisions; a person maintains it.
- `docs-sync.config.yml` drives the daily docs sync (`.github/workflows/docs-sync.yml`, calling
  `lumina-w/agents` `docs-sync.yml`), which opens a PR against `dev` that merges itself. It reads
  the `dev` branch of the source repos and updates the code-driven docs; `changelog` and
  `checkpoint` are built by a script. These files are also edited by hand: the sync keeps text the
  code does not contradict and never changes `[DECISIÓN]` lines, prices or editorial rules.
  `commercial` is bounded (only features per plan, limits, verified URLs and code contradictions
  change); protected docs are never edited, only reported.
