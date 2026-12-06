# Roadmap

The phased plan of the business operating system (governance, virtual office, AI agents, and the 16 modules) is in [business-os-roadmap.md](business-os-roadmap.md).

- [ ] Implement the [roles, permissions, invitations and approvals](roles-and-permissions.md).

## Product data synchronization

Design: pulled transactional outbox plus reconciliation, as fixed by the Lúmina W integration standard (LW-STD-IPI 1.0.2) and its contract. Lúmina OS pulls; products never call it and Lúmina OS never connects to a product database.

### Done

- `integrations` app: signed pulls, event outbox, incremental and full reconciliation, daily activity, erasure propagation, metrics with a definition version, status page for admins, cron entrypoint (`sync_integrations due`); per-source frequencies, one runner per source, resumable reconciliation, run counters, read services with data freshness, audit of account-level reads. Validated end to end on a local replica of the production topology with synthetic data.
- Mikairo serves the contract for accounts, events and activity.

### Next

- Mikairo pilot in production only (LW-STD-IPI ADR-013): network `luminaw-os-mikairo`, Mikairo's production proxy joined to it with `/internal/` allowed only from that subnet, then seven days with zero unexplained drift before the next product.
- Pending as of 2026-12-03, in order:
  1. Restore GitHub Actions for the `lumina-w` organization (jobs refused for billing). Until then no CI runs and no CD image is built.
  2. Land the open Lúmina OS work in `dev` through CI: #25 (grouped sidebar, product tabs, public catalog API), #24 (retire the TerraCore docs sync config) and a PR for the metrics tab activity card fix (`active_accounts` to `active_users_1d` and `active_accounts_30d`), today only on `feature/os-combined-integration-preview`.
  3. Mikairo production deploy: owner merges mikairo-back #48 (`stg` to `main`, carries the gateway validation fix), CD builds the image, then deploy it by digest and check that `mikairo-production-nginx` is on `luminaw-os-mikairo`.
  4. Lúmina OS production: create the `mikairo` source (`http://mikairo-production-nginx:8081/internal/commercial/v1`), run `sync_integrations meta --source mikairo`, enable it.
  5. Owner registers at app.mikairo.co as the first user and checks the product metrics tab in production.
- TerraCore, then OKRoot: plans, subscriptions and payments (models, sync jobs, revenue metrics, FX in COP with the daily TRM).
- Dashboards of the derived indicators.

### Constraints

- Product databases remain their own source of truth.
- Credentials live only in deployment environment variables, never in links, the database or the repository.
- Lúmina OS keeps only the data the contract allows; personal data is limited to B2B billing contacts, and only once approved.
