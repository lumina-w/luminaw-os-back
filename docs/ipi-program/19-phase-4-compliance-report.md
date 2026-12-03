# Phase 4 compliance report (Mikairo producer)

Date: 02-12-2026. Standard LW-STD-IPI 1.2.0, contract 1.0.2. Statuses describe
`dev` after mikairo-back #39 (`0746722`, shared with the catalog work of ADR
0016) and mikairo-docs #36. Rows unchanged since
`17-phase-3-compliance-report.md` are summarized.

Legend: Compliant; Partially compliant; Non-compliant; N/A; Pending validation.

## Brief items

| Item | Status | Evidence |
|---|---|---|
| Internal namespace, own views, selectors, errors | Compliant | `commercial` app, `/internal/commercial/v1`, problem catalogue |
| Endpoints only from the approved contract | Compliant | Contract test with `CONTRACT_REQUIRE_COMPLETE=1`, exact key sets |
| Clients and users | Compliant | `/accounts`, `/accounts/{id}`, tombstones |
| Subscriptions, payments | N/A | No billing: `404 capability_not_supported` |
| Activity and adoption | Compliant | `/activity/daily`, events |
| Commercial indicators | N/A | Computed by Lúmina OS (ADR-010) |
| No invented values, unknown is null | Compliant | `contact`, `display_name`, `country`, `acquisition` null; report gives `null` rates with no traffic |
| Normalization: UUIDs, UTC `Z`, statuses, no PII ids | Compliant | `test_contract.py`, `account_snapshot` |
| Pagination, filters, incremental sync, ties | Compliant | `test_pagination.py` (ties across boundaries, 60-row walk, updates during walk, query count) |
| Invalid cursors and parameter manipulation | Compliant | `test_parameters.py`; fixed five `500` cases |
| Restricted fields never exposed | Compliant | `test_restricted_fields_are_never_exposed` |
| OWASP API Top 10 | Compliant | API1/5 scopes per endpoint; API2 assertion auth matrix; API3 allowlists; API4 throttle, `MAX_LIMIT`, timeout; API7 the commercial API makes no outbound calls (the catalog's rebuild hooks go only to HTTPS URLs set by the operator in env); API8 strict parsing; API9 contract and inventory; API10 not applicable |
| Performance, indexes with evidence | Compliant | `18-phase-4-plan-and-deployment.md`; index approved by owner |
| No cache that breaks consistency or revocation | Compliant | `Cache-Control: no-store`; `kid` revocation read per request |
| Audit and metrics | Compliant | `InternalAccessLog`, `internal_api_report` |
| Network isolation, host excluded (D-2) | Compliant in code; Pending validation on the VPS | `deny INTERNAL_GATEWAY`, `run.sh` checks; real network not yet created |
| CI | Compliant | #39 green on `quality`, `deploy-scripts`, `audit`, `ci / gate`, gitleaks |
| Docs in English, product repo only | Compliant | mikairo-back `docs/security.md`, `deployment.md`, `environment.md`, `CHANGELOG.md` |
| Staging deployment | Pending validation | Plan in doc 18; needs authorization |
| Production deployment | Pending validation | Phase 3 owner actions and authorization |

## Standard rows changed since Phase 3

| ID | Before | Now |
|---|---|---|
| IPI-SEC-10 | Partial (D-2) | Compliant in code, Pending validation on the VPS |
| IPI-API-08 | Compliant | Compliant, now with index and tie tests |
| IPI-ERR-01 | Compliant | Compliant; malformed input no longer reaches `500` |
| IPI-GOV-02 | Pending | Pending (privacy notice, legal review) |
| IPI-DATA-12 (SHOULD) | Non-compliant | Non-compliant, not planned for the pilot |

## Defects

| ID | State |
|---|---|
| D-2 | Fixed in code (#39) |
| D-3 | Fixed (#39) |
| D-4 (new) | Fixed: malformed `limit`, `after`, dates, instants and cursor ids answered `500` |

## Gates run on the combined tree (02-12-2026)

pytest 660 passed, 2 skipped; coverage of services and selectors 91 %; ruff,
black, mypy, `check`, `makemigrations --check`, bandit clean; shellcheck clean;
`deploy/tests/run.sh` 72 passed.
