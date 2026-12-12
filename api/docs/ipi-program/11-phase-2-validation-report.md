# Phase 2 validation report: Phase 1 deliverables against the current state

Date: 2026-12-02. Scope: section 1 of the Phase 2 brief. Inputs: the Phase 1
deliverables `01` to `10` in this folder, the formalized standard in
`lumina-w/dev-standards` (`docs/internal-product-integration/`, tag `v0.8.0`,
standard 1.1.0, contract 1.0.2) and the repos where a finding needed
checking. Nothing was changed in any repo to produce this report.

Impact scale: **critical** blocks production enablement or makes a compliance
claim false; **high** makes a deliverable wrong for its reader or blocks a
roadmap phase; **medium** a gap in coverage that the brief requires; **low**
wording, stale reference or cosmetic.

## 1. Summary

| Area | Result |
|---|---|
| Consistency between per-product audits and the comparative analysis | Consistent. The facts re-checked below still hold at the audited refs. |
| Technical viability of the architecture | Viable and proven: the Mikairo pilot (producer, consumer and private network) is merged into `dev` of mikairo-back and luminaw-os. Not yet in production. |
| Compatibility with existing infrastructure | Compatible after ADR-013. The Phase 1 assumptions of Cloudflare Access and Railway no longer hold, and three Phase 1 documents still state them (V-01, V-02, V-03). |
| Compatibility with Lúmina OS architecture | Compatible: Django app plus management commands in a `sync` container (ADR-012 as amended). |
| Models, fields and states | Accurate at the audited refs. Two blocking product defects are still present (V-09, V-10). |
| Commercial requirements | Vocabulary and status model are covered; metric formulas and four definitions the brief asks for are missing (V-05, V-06). |
| Security and privacy requirements | Covered in the standard; the threat model is stale (V-02), the data classification has two tiers instead of four (V-07), and two production prerequisites are open (V-11, V-12). |
| Unverified assumptions | Listed in section 4. |
| Roadmap viability | The Phase 1 roadmap is no longer executable as written (V-01). A replacement with Phases 3 to 9 is required. |

Count by impact: 2 critical, 7 high, 7 medium, 4 low.

## 2. Findings

| ID | Impact | Finding | Evidence | Proposed resolution |
|---|---|---|---|---|
| V-01 | High | The roadmap is stale: it names TerraCore as the pilot, schedules a Railway cron, Cloudflare Access and "7 days in stg" acceptance, and its numbering (Phases 0 to 7) does not match the Phase 2 brief (Phases 3 to 9). Staging acceptance is impossible now that the internal API is production only. | `08-implementation-roadmap.md` Phases 3 and 4; ADR-013 | New roadmap with Phases 3 to 9 that records what the Mikairo pilot already delivered (decision DR-27). |
| V-02 | High | The threat model assumes Cloudflare as the edge, Railway hosting and staging-to-staging integration (T2, T11, T21, control set "stg Lumina OS only talks to stg products"). None of it applies after ADR-013. New threats are missing: lateral movement inside the shared VPS, a compromised container joining a `luminaw-os-<product>` network, the shared edge config (`/opt/shared-edge`) as a single point of failure, Docker socket access. | `05-threat-model-and-security.md` sections 2 to 4 | Updated threat model in dev-standards (`threat-model.md`). |
| V-03 | High | No shared contract test kit exists, yet standard section 12 makes "the shared contract test kit passes" a compliance condition. Phase 1 planned it (roadmap 1.3) together with a Django reference package (1.4); neither was built. Mikairo has its own contract tests (`backend/commercial/tests/test_contract.py`), which is the only executable conformance check today. | `ls dev-standards`; standard section 12 | Decision DR-26: either build the kit (Phase 3) or redefine compliance as "the product's contract tests cover the checklist items", with the kit as a SHOULD until it exists. |
| V-04 | Critical | Encryption at rest of the Lúmina OS database and backups (IPI-LOS-11) is a MUST with no implementation path on the VPS. Backups stay on the same host, unencrypted, with no off-host copy. Phase 1 deferred it to Railway, which is no longer the host. | `luminaw-os/docs/operations.md` line 106; D15 | Decision DR-24 (encrypted volume or encrypted backups plus off-host copy) before production ingestion. |
| V-05 | High | The standard defines no formula for MRR, ARR, churn, retention, conversion, revenue, growth or adoption. Section 11 delegates them to a Lúmina OS catalogue that does not exist yet. The brief requires formulas, sources and criteria, including currencies, periodicities, discounts and refunds. | standard section 11; ADR-010 | Decision DR-21 and a `commercial-model.md` in dev-standards. |
| V-06 | Medium | Four definitions the brief asks for are absent or only implicit: reactivated customer, active, canceled and expired subscription as customer states, successful and failed payment as customer events. | standard 6.1 to 6.3 | Add them to the vocabulary (DR-21). |
| V-07 | Medium | Data classification has two tiers ("may be shared", "never shared"). The brief requires four: authorized, authorized under conditions, restricted, prohibited. Contacts and acquisition data are conditional today but listed as plainly shareable. | standard 6.5 | Decision DR-22 and `data-governance.md`. |
| V-08 | Medium | The standard lacks sections the brief requires: reference architecture, observability, error handling beyond IPI-API-09, testing requirements, acceptance criteria, onboarding of a new product, maintenance, deprecation policy beyond the 6-month MAJOR overlap, and events and webhooks strategy. | standard headings | Decisions DR-23, DR-25, DR-26 and standard 1.2.0. |
| V-09 | Critical | TerraCore still cascades payments on tenant deletion, contrary to IPI-DATA-08. | `terracore-back` `backend/billing/models.py:77` (`on_delete=models.CASCADE`), origin/main `fcf19d9` | Fix in TerraCore Phase 2.1 before its internal API is enabled. Not a Phase 2 deliverable. |
| V-10 | High | OKRoot's Stripe webhook still answers `200` when processing fails, contrary to IPI-DATA-11, and OKRoot still has no local payment model (IPI-DATA-09). | `okroot-back` `apps/payments/views.py:105-108`, `apps/payments/models.py` (only `Subscription`), local origin/main `977ab13` | Fix in OKRoot Phase 2.2. Not a Phase 2 deliverable. |
| V-11 | High | Legal review under Law 1581 is pending (D14), and Mikairo's privacy policy must name the commercial analytics purpose before `INTERNAL_COMMERCIAL_API_ENABLED` is turned on in production. Retention values are working defaults only. | `10-pending-decisions.md` D14; CHECKPOINT owner items | Owner action with counsel; tracked as a Phase 6 exit criterion. |
| V-12 | High | Price catalogue mismatch (D10) is unresolved: TerraCore Enterprise is fixed in code while the landing says "a la medida"; OKRoot charges USD 4.99 in code while the landing shows COP 59,900 monthly and COP 449,000 annual. MRR for these products is not trustworthy until fixed. | `01-audit-terracore.md`, `01-audit-okroot.md`; D10 | Decision DR-14. Blocks billing metrics, not the Mikairo pilot. |
| V-13 | Medium | Decision D15 (Railway cron) is superseded but `10-pending-decisions.md` and ADR-012's context and consequences still describe Railway. ADR-012 carries an amendment line, so the record is correct, but readers of the body get the old picture. | ADR-012 lines 4 to 7 | Mark D15 superseded in the register (DR-11). No ADR edit needed. |
| V-14 | Medium | The leads store is still written with the Supabase service role key from three landings (R6). It is out of the integration's critical path, but it is the largest open PII exposure in the audit. | `01-audit-blog.md` section 7; D12 | Keep D12; schedule in Phase 7 (remaining products). |
| V-15 | Medium | Compliance checklist rows carry IDs but no reference to the standard section, which the brief requires. | `compliance-checklist.md` | Add a "Section" column. |
| V-16 | Medium | Observability exists only as two SHOULD alerts (IPI-SEC-17, IPI-SYNC-07); there is no alert channel defined for the VPS (no monitoring stack was found). | standard 5.6 and 9 | DR-25. |
| V-17 | Low | The dev-standards `README.md` of the integration docs still says the standard is 1.0.2. | `docs/internal-product-integration/README.md` table | Fix in the formalization PR. |
| V-18 | Low | Phase 1 could not fetch luminaw-os and audited a stale ref (`517f3a6`). GitHub access works now and luminaw-os was rewritten since (Phases 0.3 and 4), so the audit's Lúmina OS gaps R3 are closed on `dev`, not yet on `main`. | `03-comparative-analysis.md` section 1 | Record as resolved; promotion to `main` is an owner step. |
| V-19 | Low | `10-pending-decisions.md` lists "information needed" items that are now answered or obsolete (Cloudflare plan, Railway plan, gh authentication). | section "Information or access needed" | Superseded by the register (section 4 below lists what is still needed). |
| V-20 | Low | Okroot facts were re-checked against the local `origin/main` ref (`977ab13`), the same as Phase 1; newer commits on GitHub were not reviewed. | this report | Re-fetch before OKRoot Phase 2.2 design. |

## 3. Facts re-checked

| Fact from Phase 1 | Still true | Where |
|---|---|---|
| TerraCore `Payment.tenant` cascades | Yes | `terracore-back` `backend/billing/models.py:77` |
| TerraCore payment method cascades with the tenant | Yes (acceptable: it is a token reference, not a financial fact) | same file, line 42 |
| OKRoot webhook answers 200 on failure | Yes | `okroot-back` `apps/payments/views.py:105-108` |
| OKRoot has no local payment model | Yes | `okroot-back` `apps/payments/models.py` |
| No shared test kit or reference package | Yes | `dev-standards` tree |
| Lúmina OS backups have no off-host encrypted copy | Yes | `luminaw-os` `deploy/docs/operations.md:106` |
| Mikairo pilot producer and consumer exist | Yes, on `dev` | mikairo-back #33, #35, #36, #37; luminaw-os #9, #12, #13 |

## 4. Assumptions still unverified

| Assumption | Needed for | Who can verify |
|---|---|---|
| Lúmina W is the controller of all products' data | Privacy policy, RNBD registration | Counsel |
| Production data volumes are small (backfill and query budgets) | Phases 4 and 7 sizing | Owner, read-only count queries in production |
| Wompi and Stripe dashboards subscribe to the events the products handle | TerraCore and OKRoot billing correctness | Owner |
| The VPS can host an encrypted volume or the owner accepts encrypted backups with an off-host copy as the at-rest control | IPI-LOS-11 | Owner (Hostinger plan) |
| Supabase live schema of `public.leads` | Phase 7 leads | Owner |
| Hostinger as processor: DPA and international transfer basis | Law 1581 | Counsel |

## 5. Conclusion

The architecture decided in Phase 1 and amended on 2026-12-02 is consistent,
viable and already validated end to end by the Mikairo pilot on `dev`. What is
missing is documentation the brief requires (formulas, four-tier data policy,
updated threat model, the remaining standard sections, a pilot selection
report and a roadmap with Phases 3 to 9) and four product or platform
prerequisites (V-04, V-09, V-10, V-11) that block production enablement but
not the formalization. The decisions needed to close the gaps are in
`12-decision-register.md`.
