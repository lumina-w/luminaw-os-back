# Phase 3: local replica validation of the VPS topology

Date: 2026-12-02. Decision P3-D1 (a): before the single production
connectivity check, the Mikairo private-network setup (LW-STD-IPI 1.2.0,
ADR-013) is validated in a local Docker replica of the VPS topology. Local
Docker only: nothing ran on the VPS, DNS or Cloudflare, and nothing was
committed.

Code under test:

- mikairo-back `9993c95` (branch `security/phase-3-request-correlation`, merged
  to `dev` as `ac75e7a` during the run; the image was built before the merge
  from the same tree).
- luminaw-os `50dc66d` (branch `security/phase-3-integration-hardening`).

## Setup

Both images were built from the repos' own Dockerfiles and run with production
settings (`config.settings.production` in Mikairo, `DJANGO_DEBUG=false` in
Lúmina OS). All values were fictitious and the signing key was throwaway; it
was destroyed at the end.

| Piece | Replica | Production equivalent |
|---|---|---|
| Private network | `p3replica-luminaw-os-mikairo`, 172.30.50.0/24 | `luminaw-os-mikairo`, 172.30.50.0/24 |
| Edge network | `p3replica-edge`, 172.30.230.0/24 | shared edge network |
| Mikairo proxy | `nginx:1.27-alpine`, repo `deploy/nginx` mounted as in `compose.yml`, `PROXY_MODE=behind-edge`, `INTERNAL_SUBNET=172.30.50.0/24`, alias `mikairo-production-nginx` on the private network, no host port | same |
| Mikairo API | repo image, gunicorn, PostgreSQL 16, Redis 7, `INTERNAL_COMMERCIAL_EDGE=private-network`, audience `mikairo:prod`, issuer `lumina-os:prod` | same |
| Mikairo front | plain `nginx:1.27-alpine` | PWA image |
| Lúmina OS | repo image as the sync container, own PostgreSQL 16, `INTEGRATIONS_ALLOWED_HOSTS=mikairo-production-nginx`, `INTEGRATIONS_ENVIRONMENT=prod`, alert recipient set, console mail backend | sync container, Brevo SMTP |

Rendered proxy configuration: `20-edge.conf` and `30-internal.conf` enabled,
`00-http.conf` and `10-https.conf` disabled.

## Results

| # | Check | Command (summary) | Expected | Observed | Result |
|---|---|---|---|---|---|
| 1 | Handshake over the private network | `sync_integrations meta --source mikairo` in the Lúmina OS container, base URL `http://mikairo-production-nginx:8081/internal/commercial/v1` | `/meta` 200; the sent `X-Request-ID` is in Mikairo's `InternalAccessLog` | 200; `request_id=101e9c3b-...` is in the client log and in `InternalAccessLog` with `kid`, scope and status 200; source metadata `prod`, contract 1.0.2, capabilities accounts, events, activity | Pass |
| 1b | All jobs | `sync_integrations due` | every job succeeds | `/meta`, `/accounts` (x2), `/events`, `/activity/daily` 200; `integration_key` audit event for the new `kid` | Pass |
| 2 | Negative authentication matrix through the proxy | `matrix.py`: assertions signed in the Lúmina OS container, sent to port 8081 | 401 or 403 with a problem body echoing `request_id` | no token 401 `unauthenticated`; expired 401 `token_expired`; aud `mikairo:stg` 401 `invalid_audience`; wrong iss 401 `invalid_audience`; unknown kid 401 `unknown_key`; known kid with a foreign key 401 `unauthenticated`; replayed jti 401 `replayed_token`; meta scope on `/accounts` 403 `insufficient_scope`; unknown path 404 `not_found`. `request_id` echoed in all 9 cases; both valid controls 200 | Pass |
| 2b | Lúmina OS stops on 401 (IPI-ERR-03) | `sync_integrations meta` with an unregistered `INTEGRATIONS_SIGNING_KEY_ID` | source disabled, audit event, alert | 401 `unknown_key`, one attempt; `enabled=False`; `SyncRun.detail` carries the request id; `integration_auth` audit event (user `system`, status 401); `auth_failed` alert emailed to the recipient with no token in the body; the next `due` run skips the source | Pass |
| 3a | Port 8081 from the edge network | curl from a container on `p3replica-edge` | 403 | 403 (nginx deny) | Pass |
| 3b | Port 8081 from Mikairo's default network | curl from a container on the Mikairo network | 403 | 403 (nginx deny) | Pass |
| 3c | Port 8081 from an unrelated network | curl to 172.30.50.2:8081 from `p3replica-outside` | unreachable | timeout | Pass |
| 3d | Port 8081 from the host | `docker port` and curl from the host to 172.30.50.2:8081 | no host port; deny | no published port; the request **reached Django** (401) from the bridge gateway 172.30.50.1 | Finding D-2 |
| 3e | Port 8081 outside `/internal/` | curl `/api/v1/health` on 8081 from the subnet | 404 | 404 | Pass |
| 3f | Internal rate limit | 20 parallel requests from the subnet | burst 10 then 429 | 11 passed to Django (401), 9 got 429 | Pass |
| 4 | `/internal/` on the public server | curl port 80 from the edge with `X-Real-IP`, with and without a bearer token, and from the subnet | 404 | 404 in all three | Pass |
| 5 | Public API and app unaffected | curl `/api/v1/health` and `/` through the public server | 200 | 200 and 200; without `X-Real-IP`, 400 as designed | Pass |
| 6 | Destination allowlist | `validate_https` and `ProducerClient` on `http://db:5432/`, `http://mikairo-production-nginx.evil.test/x`, `https://mikairo-production-nginx@evil.test/x`, `http://172.30.50.2:8081/...`, `http://localhost:8081/x`; then a source pointed at `db` and `sync_integrations due` | refused before any request | all 5 refused by both; the scheduler raised a `destination` alert and sent no request | Pass |

## Findings

**D-1 (luminaw-os, high, existing before Phase 3).** `ProductSource.base_url`
is a Django `URLField`. Its built-in `URLValidator` rejects single-label hosts,
so `http://mikairo-production-nginx:8081/internal/commercial/v1` fails
`full_clean()` with "Enter a valid URL." The Django admin form runs that
validation, so `deploy/docs/operations.md` step 5 ("In Django admin, add a Product
source ... base URL from the table above") cannot be done as written.
`validate_https` and the client accept the URL. The unit tests call
`validate_https` directly, which is why they missed this.

In the replica the source was created with `objects.create`. Fix in
luminaw-os: make the field a `CharField` (or a `URLField` with a URL
validator that accepts single-label hosts) and keep `validate_https`. The
change needs a migration and a test that runs `full_clean()` with the alias.

**D-2 (mikairo-back, low).** `allow ${INTERNAL_SUBNET}` also admits the bridge
gateway (`.1`, the VPS host itself), so any process on the host can reach
port 8081. The assertion check still applies (the request got 401), so this
is one layer less, not a bypass. Possible fixes:

- Add `deny <gateway>;` before the `allow`.
- Allow only the Lúmina OS sync container's address, if it gets a fixed one.

Either is optional hardening for a later PR.

**Note.** Both `invalid_audience` (wrong aud) and a wrong `iss` return the same
code. This matches the contract's codes and is not a defect.

## Deviations from production

- No shared edge proxy, TLS or Cloudflare. The edge was simulated with curl
  on the edge network, sending the `X-Real-IP` and `X-Forwarded-Proto` headers
  the edge sets.
- Subnets other than 172.30.50.0/24 were chosen locally (edge 172.30.230.0/24).
- Mikairo front was a stock nginx image, not the PWA.
- Mail used the console backend, not Brevo.
- Only synthetic data: Mikairo had no accounts beyond what migrations create.
- Single host, Docker 29.9.3 and Compose 5.7.1. The VPS versions may differ.

## What this does not prove

- That the VPS networks, subnets and aliases are created as documented. That
  is the owner window, `deploy-edge.sh --check`.
- The production edge's behaviour for `/internal/` on the public hostnames.
  The single production check (`commercial.meta:read`) covers it.
- Clock skew between the real hosts, real TLS, real email delivery and backups.
- Behaviour under real data volumes.
