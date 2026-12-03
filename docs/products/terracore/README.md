# TerraCore internal documentation

Internal, commercial, and product-level documentation for TerraCore, moved here from `lumina-w/terracore-docs` on 2026-12-03.

## Structure

- Product docs follow the `<type>-YYYY-MM-DD.md` naming convention (one current file per type).
- `brand.md` and `commercial.md` are living documents without a date suffix.
- `business-model-2026-10-04.md` is a protected document: do not edit automatically.
- `roadmap-2026-12-03.md` is the product-wide TerraCore roadmap (including the pending AI assistants proposal).
- `COORDINACION-REMEDIACION-*.md` are closed historical remediation records.

## Daily docs sync (pending)

`docs-sync.config.yml` was moved from `terracore-docs` and points to the `dev` branch of `terracore-back`, `terracore-front`, and `terracore-page`.

The daily sync workflow (`.github/workflows/docs-daily-sync.yml` calling `lumina-w/agents/.github/workflows/docs-sync.yml@v4`) was removed from `terracore-docs` and has **not** been enabled in `luminaw-os` yet because `docs-sync.yml@v4` currently searches for dated markdown files only at the repository root and does not support a target subdirectory such as `docs/products/terracore/`. Once `lumina-w/agents` adds `docs_dir` support, add the caller workflow in `.github/workflows/` pointing to `docs/products/terracore/docs-sync.config.yml` and ensure the required secrets (`CLAUDE_CODE_OAUTH_TOKEN`, `DOCS_SOURCES_READ_TOKEN`, `PROMOTE_TOKEN`) are available to this repository.
