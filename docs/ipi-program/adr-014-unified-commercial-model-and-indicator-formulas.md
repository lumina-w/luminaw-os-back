# ADR-014. Unified commercial model and indicator formulas in the standard

> Moved here on 2026-12-04 from `lumina-w/engineering-standards` (`docs/internal-product-integration/`): commercial definitions and indicator formulas are internal business documentation. References to `standard.md`, `data-governance.md` and other ADRs point to that directory of `engineering-standards`.

- **Status:** Accepted on 2026-12-02 by the owner (register DR-21). Extends ADR-006 and ADR-010.
- **Context:** ADR-010 put indicators in Lúmina OS but left their definitions to a metric catalogue that did not exist. Products differ: TerraCore bills organizations, OKRoot and Mikairo serve individuals, Mikairo has no billing. Without shared definitions the same word (customer, churn, MRR) would mean different things per product and per rewrite of Lúmina OS.
- **Decision:** the normative definitions, normalization rules and version 1 formulas live in `commercial-model.md`, part of the standard. Lúmina OS implements them, stores every value with its definition version and never recomputes stored values in place. A customer is an account, so members of one organization are one customer. MRR uses the subscription price normalized to a month, in COP at the TRM of the measurement date, counting `active` and `past_due` of paying customers only. Refunds and one-off charges affect revenue, never MRR.
- **Alternatives:** formulas only in Lúmina OS code (rejected: no review outside the code, lost on a rewrite); each product defines its own (rejected: not comparable).
- **Consequences:** a definition change is a MINOR of the standard plus a new metric version. Limitations the contract cannot cover (discounts, taxes, history before outbox go-live) are documented instead of estimated.
