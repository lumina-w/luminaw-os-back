# TerraCore internal documentation

Internal, commercial, and product-level documentation for TerraCore, moved here from `lumina-w/terracore-docs` on 2026-12-03.

## Structure

- Product docs follow the `<type>-YYYY-MM-DD.md` naming convention (one current file per type).
- `brand.md` and `commercial.md` are living documents without a date suffix.
- `business-model-2026-10-04.md` is a protected document: do not edit automatically.
- `roadmap-2026-12-03.md` is the product-wide TerraCore roadmap (including the pending AI assistants proposal).
- `COORDINACION-REMEDIACION-*.md` are closed historical remediation records.

## Daily docs sync (retired)

The daily markdown docs sync workflow (`docs-daily-sync.yml` / `docs-sync.config.yml`) has been retired. Live commercial and operational metrics come from `integrations/` via signed API pulls, and strategic product docs in this folder are updated manually when product decisions change.
