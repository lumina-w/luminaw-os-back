# Decisions (resolved 2026-12-01)

Date: 2026-12-01. On 2026-12-01 the owner approved every recommendation below as a block, with two changes:

- **D4 changed:** the pilot product is **Mikairo**, not TerraCore.
- **D5 resolved:** TerraCore, OKRoot and Mikairo are all in production.

Consequences of piloting with Mikairo: the pilot exercises the `accounts`, `events` and `activity` capabilities only (Mikairo has no billing). Billing capabilities (`plans`, `subscriptions`, `payments`) are proven later with TerraCore (second) and OKRoot (third).

Items D14 (legal retention periods) and the legal review of Law 1581 still need counsel; the approved values are the working defaults until then.

| ID | Decision | Options | Recommendation | Blocks |
|---|---|---|---|---|
| D1 | Integration architecture | Polling only; push webhooks; broker; hybrid pulled outbox + reconciliation | Hybrid pulled outbox + reconciliation (ADR-001 to 003) | Everything |
| D2 | M2M authentication | Signed JWT assertion; OAuth 2.0 Client Credentials with an AS; HMAC; mTLS only | Signed JWT assertion (ADR-004), upgradeable to an AS later | Phase 1.4, 3 |
| D3 | Edge/network layer | Cloudflare Access service token; Cloudflare mTLS; private overlay (Tailscale/WireGuard) | Cloudflare Access service token if the current Cloudflare plan allows it; otherwise overlay network. Needs Cloudflare plan details | Phase 3.2 |
| D4 | Pilot product | TerraCore; OKRoot; Mikairo | **Approved: Mikairo** (owner override of the TerraCore recommendation) | Phase 3 |
| D5 | Mikairo production status | The brief says three products are in production; Mikairo's docs roadmap has "Production deployment" unchecked and its landing says it is not open to the public yet | Confirm status; include Mikairo in Phase 2/5 regardless, with accounts/events/activity only | Phase 5.2 |
| D6 | Personal data in Lumina OS | None; B2B billing contact only (scope `commercial.contacts:read`); full contacts | B2B billing contact only for TerraCore organizations; no B2C PII | Contract, legal |
| D7 | Account identifiers | Existing UUID PKs; new opaque ids | Existing UUIDs where already used (TerraCore `Tenant`, Mikairo `User`); new opaque UUID for OKRoot, whose `User` (`apps/users/models.py:26`) declares no explicit primary key and therefore uses Django's sequential auto id `[VERIFIED]` | Phase 3 |
| D8 | OKRoot revenue source | Persist invoices/payments in OKRoot (standard-compliant); Lumina OS reads Stripe directly with a restricted key | Persist in OKRoot | Phase 2.2 |
| D9 | Reporting currency and FX | COP or USD; FX source (Banco de la Republica TRM, provider rate) | COP with daily TRM | Phase 6 |
| D10 | Canonical price catalogue | OKRoot: USD 4.99 in backend vs COP 59,900 monthly and COP 449,000 annual on landing; TerraCore: Enterprise hard-coded COP 10M vs "a la medida" on landing | Business decision; then make the backend the single source and fix the landing | Phase 2, MRR accuracy |
| D11 | Contract home | `dev-standards`; new `lumina-w/contracts` repo | `dev-standards` for the standard; contract in `dev-standards/contracts/` until more contracts exist | Phase 1 |
| D12 | Leads | Read-only role + restricted view in Supabase; move lead ownership into Lumina OS; leave out of scope | Read-only role + view first; evaluate ownership move later | Phase 5.3 |
| D13 | License customers | Count as paying with zero revenue; separate "licensed" category | Separate "licensed" category, excluded from MRR and paying counts | Metrics |
| D14 | Retention periods and activity definitions | Legal retention of payment facts (10 years proposed), outbox 90 days, PII 24 months after churn; qualifying actions per product | Approve after legal review; each product lists its qualifying actions in docs | Phase 2, 4 |
| D15 | Lumina OS runtime and hosting | Railway cron service; Celery; move Lumina OS hosting | Railway cron, subject to plan confirmation, encryption at rest and DPA | Phase 4 |
| D16 | Blog scope | Include aggregates now; later; never | Later (Phase 5.4), aggregates only | Phase 5.4 |
| D17 | Historical backfill | Start history at outbox go-live; synthesize initial events from current state | Emit one synthetic `*.created` / current-status event per entity at go-live, flagged `synthetic=true`; metrics needing history start at go-live | Phase 2 |

## Information or access needed before final conclusions

- GitHub CLI was not authenticated in the audit environment, and `luminaw-os` could not be fetched: remote tips newer than local refs were not reviewed. Please confirm the latest `main` SHAs or run `gh auth login`.
- Cloudflare plan and current rules per product hostname (needed for D3).
- Railway plan: cron support, backups, encryption at rest, static egress (D15, ADR-005).
- Supabase live schema of `public.leads` (committed DDL is known to differ).
- Wompi and Stripe dashboard configuration (webhook URLs, events subscribed, environments).
- Production data volumes per product (sizing of backfill and query budgets).
- Legal counsel availability for the Law 1581 review.
