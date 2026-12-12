# Phase 6 validation report (Mikairo pilot and Lúmina OS)

Date: 09-12-2026. Standard LW-STD-IPI 1.3.0, contract 1.1.0. The owner
authorized Phase 6 on 09-12-2026, local first. Every drill ran on the local
stacks (`os-api` for Lúmina OS on `dev`, `mikairo-os` for Mikairo on `dev`),
joined on the `os-net` network with the local signing key `lumina-os-local-dev`.
Production runs of the same drills are listed at the end: they need Phase 3 in
production first.

Legend: Passed (local); Pending (production); Fixed (a finding the drill raised,
fixed on `dev`).

## Summary

| Sub-stage | Result | Evidence |
|---|---|---|
| 6.1 7 days of production sync | Pending | Needs Phase 3 in production (networks, edge, OS production, signing key) |
| 6.2 Erasure drill | Passed (local) | Account created, deleted, purged; the OS replica went active, deleted, erased within 14 s of the purge |
| 6.3 Key rotation drill (standard 15.3 steps 1 to 3) | Passed (local); one finding, fixed | Both kids trusted: both 200; old kid removed: old 401 `unknown_key`, new 200 |
| 6.4 DAST baseline (IPI-TEST-11) | Passed (local); one high reported, triaged as a false positive | Unauthenticated and authenticated ZAP scans of the internal and public APIs |
| 6.5 Staleness alert | Passed (local) | Source stopped; after the 30-minute window the OS sent "Mikairo: No successful event pull for 30 minutes" |

No open high finding. Phase 6 is accepted locally; the production runs below
close it.

## 6.2 Erasure drill

- A Mikairo account was created for the drill with the consenting privacy policy
  version (Mikairo shares account data only for accounts that accepted the
  version naming the purpose), so the OS replicated it as `active`.
- The account requested deletion (re-authentication patched in the drill shell),
  then `purge_due_accounts` purged it.
- Lúmina OS events: `account.created`, `account.deleted`, `account.erased`. The
  replica row became a tombstone 14 s after the purge, far inside the 72-hour
  limit. No email address or other personal field remained in the OS replica
  (checked for any `@` in the account and event rows).

## 6.3 Key rotation drill

- Step 1: a second key pair was generated and its public key added to Mikairo's
  `INTERNAL_COMMERCIAL_PUBLIC_KEYS` next to the current one. Assertions signed
  with either kid: 200.
- Step 2: the OS switched to the new kid. Sync runs succeeded.
- Step 3: the old kid was removed from Mikairo. An assertion with the old kid:
  401 `unknown_key`; with the new kid: 200.
- The original configuration was restored afterwards and the drill keys deleted.

Findings:

- **R-1 (low, fixed).** The access log recorded `kid=''` for a request refused
  with `unknown_key`, so step 4 (trace any use of a retired or compromised key)
  could not be done. Refused requests now log the `kid` their header claims,
  unverified, printable only, at most 64 characters: lumina-w/mikairo-back#138,
  and TerraCore inside lumina-w/terracore-back#427 (its internal API is not on
  `dev` yet).
- **R-2 (procedure).** The first `401` after a rotation disables the source in
  the OS on purpose (IPI-ERR-03). The rotation runbook needs an explicit step:
  after step 3, re-enable the source in `/integrations/` and run
  `sync_integrations events --source <slug>`.

## 6.4 DAST baseline

Target: the local Mikairo API through a loopback-only proxy (`127.0.0.1:18000`);
no request reached production.

- **Unauthenticated scan** (ZAP quick scan): every internal path answers 401
  without a signed assertion, so ZAP had nothing to crawl behind it. The public
  catalog API (`/api/v1/public/plans`) gave two passive alerts:
  - **D-1 (medium as reported, low in context).** No `Content-Security-Policy`
    header on JSON answers. A JSON API renders no HTML; add a restrictive CSP
    (`default-src 'none'; frame-ancestors 'none'`) at the edge for API paths.
  - **D-2 (low).** The `Server` header shows the server name and version. Local
    is the development server; check the production edge and drop the version
    there (`server_tokens off`).
- **Authenticated scan:** ZAP imported both vendored contracts
  (`contract/internal-commercial/v1`, `contract/catalog/v1`) and actively
  scanned every path through a signing proxy that adds a fresh single-use
  assertion to each request with read scopes only (`catalog:write` was not
  granted, so the scan could not change data).
  20 minutes of active scan, three alerts:
  - **SQL Injection (high as reported, confidence low): false positive.** All 17
    instances are `PATCH` or `DELETE` on `/internal/catalog/v1/*` and the public
    catalog paths whose only evidence is a `500`. Mikairo's log shows every one
    was `OperationalError: too many clients already`: the scan exhausted the
    local PostgreSQL connections (development server, no pooling). The same
    requests repeated after the scan answer `403 insufficient_scope`, as the
    read-only scopes require; no SQL is built from input (Django ORM only).
  - **Application Error Disclosure (low): same cause.** The `500` bodies came
    from the connection exhaustion; with `DEBUG` off the internal API answers a
    `Problem` without the error text.
  - **D-2 again (low):** `Server` header with the version on the internal paths.
  - **D-3 (low, follow-up).** Under load the database refuses connections and
    the API answers `500` instead of `503`. Production runs Gunicorn with a fixed
    worker count, so it is less likely there; still worth mapping
    `OperationalError` to a `503 unavailable` Problem with `Retry-After` in both
    internal APIs, which the OS already retries.

## 6.5 Staleness alert

- `INTEGRATIONS_ALERT_EMAILS` set for the drill; Mikairo's API container
  stopped; the scheduler run with the clock 31 minutes ahead.
- The client retried five times (`network_error`), the events run failed, and
  `alert(... STALE ...)` sent the email "[Lúmina OS] Mikairo: No successful
  event pull for 30 minutes" and stored the notice. Mikairo was restarted.
- Found on the way: the local OS has `INTEGRATIONS_ALERT_EMAILS` empty, so
  alerts only reach the log locally. Production needs it set together with SMTP
  (Phase 3.6).
- Found on the way: the earlier rotation drill had left the Mikairo source
  disabled (R-2); it was re-enabled before this drill.

## Related changes made during Phase 6

- Mikairo declares `plans`, `subscriptions` and `payments` (lumina-w/mikairo-back#135,
  merged): plans come from the catalog, one contract plan per paid interval
  (`pro_month`, `pro_year`), and subscriptions and payments answer empty pages
  until Mikairo charges. Owner decision of 09-12-2026: the OS must read them now
  and show zero, not "no data". This replaces proposed addition 6 of the
  product page section in `14-implementation-roadmap.md`.
- Mikairo's local catalog was empty because `seed_catalog` had not run on that
  stack; production needs the same check (P.2).

## Production runs still open

| Item | Needs |
|---|---|
| 6.1 seven days of sync with no unexplained drift | Phase 3.1 to 3.5 in production, Mikairo source configured (5.2, 5.3) |
| 6.2 erasure drill in production | Same; one account created for it |
| 6.3 rotation drill in production, with step 4 traced in `internal_api_report` | Production signing key (3.5) and #138 deployed |
| 6.5 staleness email in production | Alert email delivery (3.6) |
| D-1, D-2 on the production edge | Phase 3.2 edge config |
