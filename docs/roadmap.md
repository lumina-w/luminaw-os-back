# Roadmap

## Product data synchronization

Design: pulled transactional outbox plus reconciliation, as fixed by the Lúmina W integration standard (LW-STD-IPI 1.0.2) and its contract. Lúmina OS pulls; products never call it and Lúmina OS never connects to a product database.

### Done

- `integrations` app: signed pulls, event outbox, incremental and full reconciliation, daily activity, erasure propagation, metrics with a definition version, status page for admins, cron entrypoint (`sync_integrations due`); per-source frequencies, one runner per source, resumable reconciliation, run counters, read services with data freshness, audit of account-level reads. Validated end to end on a local replica of the production topology with synthetic data.
- Mikairo serves the contract for accounts, events and activity.

### Next

- Mikairo pilot in production only (LW-STD-IPI ADR-013): network `luminaw-os-mikairo`, Mikairo's production proxy joined to it with `/internal/` allowed only from that subnet, then seven days with zero unexplained drift before the next product.
- TerraCore, then OKRoot: plans, subscriptions and payments (models, sync jobs, revenue metrics, FX in COP with the daily TRM).
- Dashboards of the derived indicators.

### Constraints

- Product databases remain their own source of truth.
- Credentials live only in deployment environment variables, never in links, the database or the repository.
- Lúmina OS keeps only the data the contract allows; personal data is limited to B2B billing contacts, and only once approved.
