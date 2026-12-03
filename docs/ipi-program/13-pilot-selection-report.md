# Pilot product evaluation and selection

Date: 2026-12-02. Deliverable 11 of the Phase 2 brief. Sources: the Phase 1
audits (`01-audit-*.md`, refs of 2026-12-01) and the re-checks of
`11-phase-2-validation-report.md`. Decision: DR-28, approved by the owner on
2026-12-01 (Mikairo). This report records the comparison behind it.

Scale: 3 favourable, 2 neutral, 1 unfavourable for a first pilot.

## 1. Comparison

| Criterion | TerraCore | OKRoot | Mikairo |
|---|---|---|---|
| Backend maturity | 3: Django 6, DRF, Celery and beat, drf-spectacular, roles and plan permissions | 2: Django 5.1, cron jobs, unversioned API, public schema endpoint | 3: Django 5.2, Celery, contract-first OpenAPI with checksummed copies and contract tests |
| Production stability | 3: in production with paying tenants | 2: in production, webhook failures hidden by `200` answers | 2: in production (D5), smallest user base |
| Commercial model complexity | 1: B2B organizations, trials, Wompi recurring charges, licenses, Enterprise custom price | 2: B2C, one paid plan, Stripe Checkout | 3: B2C, no billing |
| Data availability and quality | 2: payments stored, currency implicit, state overwritten, payments cascade on tenant deletion | 1: no local payments, `last_login` never written, sequential ids | 2: accounts and activity signals exist, no billing data, state overwritten |
| Existing infrastructure | 3: shared VPS, Docker, nginx restricted locations | 3: same | 3: same, plus an internal proxy pattern ready |
| Security controls | 3: CodeQL, gitleaks, Trivy, Dependabot | 1: no dependency scan in back, health data on `User` | 3: pip-audit, bandit, gitleaks, Dependabot, strict privacy requirements |
| Implementation effort | 1: billing resources and blocking fixes (V-09) before exposure | 1: local payment model and webhook rework first (V-10) | 3: mandatory resources only |
| Operational risk | 1: revenue data wrong would mislead decisions; Wompi flows touched | 1: Stripe retry storms if webhook handling changes | 3: no money involved; failure affects only analytics |
| Dependencies | 2: D10 price decision for Enterprise | 1: D8 local payments, D10 prices | 3: none beyond the privacy notice update |
| Representativeness | 3: exercises billing, the hardest part | 2: B2C billing with an external provider | 2: proves the whole mandatory contract, auth, network and sync; not billing |
| **Total** | **22** | **16** | **27** |

## 2. Recommendation

Mikairo as the pilot, TerraCore second, OKRoot third, as approved on
2026-12-01.

- Mikairo validates everything that is common to every product (contract,
  authentication, private network, outbox and gap-free cursor, erasure,
  activity aggregates, Lúmina OS ingestion) with no money at stake.
- Its gap is representativeness for billing. TerraCore closes it as the
  second product, once V-09 is fixed and the Enterprise price decision (DR-14,
  approved 2026-12-02) is implemented.
- OKRoot goes last because it first needs a local payment model and webhook
  rework (DR-16, V-10).

## 3. Outcome so far

The pilot already confirmed the choice: the Mikairo producer (mikairo-back
#33, #35, #36, #37) and the Lúmina OS consumer (luminaw-os #9, #12, #13) are
merged into `dev`, verified end to end locally, and surfaced two standard
fixes (1.0.1 gap-free cursor, 1.0.2 `method_not_allowed`) at no production
risk. Production enablement is pending Phases 3 to 6 of
`14-implementation-roadmap.md`.
