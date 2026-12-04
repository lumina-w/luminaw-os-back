# Phase 0 architecture

## Boundaries

Lúmina W OS is a private panel. Its UI is `luminaw-os-front` (React) over the internal API `/api/v1/`; the server-rendered `os_ui` templates are frozen and take security and bug fixes only. Django owns authentication, authorization, validation, transactions, and persistence. Tailwind CSS supplies the existing Atomic Design system. The `integrations` app pulls commercial data from product backends (see Product integrations below). There is no billing, AI, automation, team management, or department-level permission model.

Access follows the business roles of `roles-and-permissions.md`, resolved by `governance.access.access_for`. The role comes from one Django group: `os-owner`, `os-development`, `os-commercial` or `os-read-only`; superusers count as owners. A non-owner also needs an active `governance.Membership` listing the assigned products and the granted sections (`catalog`, `technical`, `commercial`), always within the limits of the role: Commercial never gets `technical`. Without one, or while it is pending or rejected, or with the account suspended (`is_active` off), a collaborator sees nothing. Memberships come from `governance.Invitation`: single-use, expiring, only the SHA-256 of the token is stored, and the raw link and QR are returned once when the owner creates it. Accepting it (`/api/v1/auth/invitations/<token>/`, public) creates the account with the invitation's grants and a pending membership; the owner approves, rejects, edits, suspends or reactivates collaborators at `/api/v1/people/`.

- API (`/api/v1/`): every read is limited to the granted sections and the assigned products (lists, details and dashboard metrics); product and service payloads drop client data without the `commercial` section. Only the owner's writes apply directly. When the owner enables `can_request_changes` on a membership, a Development member (technical section) or a Commercial member (commercial section) may send the same create, update or delete calls: they are validated, checked against the assigned products and stored as a pending `governance.Approval` (answer `202`), with the proposed payload and the record as it was. The owner approves or rejects at `/api/v1/approvals/<id>/approve|reject/`; approval applies the change through the same serializer, and a change that no longer validates stays pending. Read-only never requests, and catalog writes and the win, client-link and refresh actions stay owner-only.
- Panel (`os_ui`, frozen): every view declares a minimum role with `os_ui.roles.role_required`, which also requires a session; a test fails if a new URL forgets it. The panel serves the owner only, so collaborators use the React front.

A signed-in user with none of these groups gets 403 everywhere, so a new account has no access until the owner adds it to a group in Django admin. Django session authentication uses the built-in user model and CSRF protection. The internal API login accepts an email and password, and the email must identify exactly one account, ignoring case. Pages hide the links, forms and navigation items the user's role cannot open. `/login/` is the only public application page. Django admin also requires the staff flag.

The internal API documents itself for Lúmina W developers: `/api/v1/schema/` (OpenAPI), `/api/v1/docs/` (Swagger UI) and `/api/v1/redoc/` answer only to a staff user with a verified MFA session; everyone else gets 403. Swagger and ReDoc assets are served from the app (drf-spectacular sidecar), so the CSP stays `'self'`. The public catalog API and the product integration contract are not part of this schema.

`AuditEvent` is an append-only log, read-only in Django admin: every sign-in, failed sign-in and sign-out, every state-changing request (POST and other unsafe methods, with its response status) and every 403 refusal, each with the user and path. The same line goes to the application log.

Sign-in has two steps. After the password, `RequireMFAMiddleware` sends the user to `/login/verify/` for a TOTP code (django-otp), or to `/login/setup/` to enrol an authenticator app if they have none yet; no other page, Django admin included, opens until the code is accepted. Wrong codes are throttled per device by django-otp. Wrong passwords are throttled per username by django-axes: after `DJANGO_LOGIN_FAILURE_LIMIT` failures (default 5) the username is locked for `DJANGO_LOGIN_COOLOFF_MINUTES` (default 15) and every attempt answers 429. The key is the username alone because the client IP behind Cloudflare and the edge proxy is either the proxy's or a spoofable header. The `next` parameter is followed only when it points to this host.

## Data model

- `Product`: a product with a type of web application, mobile application, landing page, API or backend, or AI chatbot; plus description and state.
- `Service`: a service definition with description, scope, and state.
- `Client`: a reusable organization or person record with principal contact details and notes.
- `CommercialRelationship`: connects one client to exactly one product or one service. Database uniqueness prevents the same client-target relation from being stored twice. The product detail provides the manual association form, and a TerraCore relation can retain the original account URL.
- `Opportunity`: a prospect or client, one product or service interest, stage, next action, and local follow-up date.
- `ToolLink`: a directory entry with name, URL, purpose, and optional product.
- `ExternalLink`: a custom-named external URL attached to exactly one product or service. It can represent a public site, repository, documentation, administration panel, deployment, or provider dashboard.
- `ProcessGuide` and `ProcessStep`: reusable process content with ordered steps, related links, and explicit confirmation markers.

An opportunity has exactly one interest through a database check constraint. A commercial relationship has exactly one target through another check constraint. PostgreSQL unique constraints enforce one client-product and one client-service relationship.

## Sales workflow

1. Create an opportunity with a product or service, one of `New`, `In conversation`, `Proposal sent`, `Won`, or `Lost`, a next action, and a follow-up date.
2. Home calculates today and overdue follow-ups from the panel server's `America/Bogota` local date and includes only open opportunities.
3. Open the opportunity and select an existing client or enter the data for a new client.
4. Mark it won. The client creation or selection, opportunity update, and commercial relationship creation execute in one database transaction.
5. Repeating the winning request does not duplicate the relationship because `get_or_create` and the database unique constraint both protect it.

## Data loading

`python manage.py load_portfolio_data` is idempotent and loads the published Lúmina W portfolio and service catalogue. It does not create clients, opportunities, tool links, or process guides.

## Product integrations

Full reference (data dictionary, source of truth, flows, rollback, limitations): `docs/integrations.md`.

Lúmina OS is the only consumer of each product's internal commercial API (`/internal/commercial/v1`, contract 1.0.2 vendored in `contract/internal-commercial/v1`, standard LW-STD-IPI 1.2.0). It only pulls; products never call it.

- **Authentication.** Every request carries a fresh EdDSA (Ed25519) JWT signed with `INTEGRATIONS_SIGNING_KEY`: `kid` header, `iss=lumina-os:<env>`, `aud=<product>:<env>`, the one scope the endpoint needs, `exp` 60 s after `iat`, a single-use `jti`. Retries sign a new one. On the VPS the producer is reached over its private network `luminaw-os-<product>` (LW-STD-IPI ADR-013). Redirects are not followed. Neither tokens nor the key reach logs or `SyncRun`.
- **Destinations.** A base URL must use HTTPS, or plain HTTP to a single-label private network alias, and its host must be in `INTEGRATIONS_ALLOWED_HOSTS`; the model validator and the client both check it, so an admin cannot point a source at another container or an arbitrary address (SSRF). No credentials in URLs.
- **Correlation and logs.** Every attempt sends a fresh `X-Request-ID` (UUID4) that the producer stores in its access log and returns in problems; each attempt is logged as `integrations.request` with path, status, latency, request id and attempt number. Timeouts are 10 seconds to connect and to read (IPI-SYNC-04).
- **Sources.** `ProductSource` (created in Django admin) holds the base URL and whether it is enabled; `/meta` fills in environment, contract version, capabilities and reporting timezone, and a product, environment or contract-major mismatch fails the pull.
- **Jobs** (`integrations/sync.py`), each recorded as a `SyncRun` with what it read, created, updated, skipped and retried: event pull every 5 minutes (applied once per `(source, event_id)`, cursor stored with its batch; a 410 `cursor_expired` rewinds the cursor and holds events until a full reconciliation succeeds), incremental account snapshot hourly (watermark minus 10 minutes), full reconciliation daily (checkpointed page by page so an interrupted walk resumes; corrects and counts drift; drift above 0.5 percent raises the `drift` alert). Each source sets its own event, incremental and full frequency within the standard's bounds, and one runner holds a source at a time (lease). Daily activity runs every 6 hours (backfills 90 days, then re-fetches the last 7 days on each run so late or recomputed days are picked up), and metrics every 6 hours; the commercial profile (`/profile`, only from producers that declare `profile`) is pulled every 6 hours and replaced whole.
- **Local development.** With `DJANGO_DEBUG=true`, integration credentials may be read from the ignored `.env.integration.json`; explicitly configured environment variables take precedence. An allowlisted loopback HTTP endpoint is permitted only in debug mode.
- **Replica.** `ExternalAccount` (never overwritten by an older snapshot), `CommercialEvent` (immutable archive), `ActivityDaily`, `ProductProfile` (producer-owned commercial profile), `MetricSnapshot` (value plus definition version, so a formula change never rewrites history). An `account.erased` event, an erased tombstone or a 404 on reconciliation turns the account into a tombstone and empties the data of its account events, including events that arrive later through a replay.
- **Failure handling.** Retries with backoff and jitter on network errors, 408, 429 and 5xx, honouring `Retry-After`; other 4xx fail at once. A producer outage (network error, 5xx, 429) ends the source's tick; any other failure fails only its job. Five failed ticks in a row pause the source for 30 minutes. A full reconciliation that hits its page cap fails instead of acting on a partial list, and the next run resumes from its checkpoint. A `401` or `403` from a producer is a configuration fault (IPI-ERR-03): the source is disabled, an `integration_auth` audit event is written, and an alert goes out; an admin re-enables it after fixing the keys. The first tick signing with a new `kid` writes an `integration_key` audit event, so every rotation leaves a record.
- **Alerts** (`integrations/alerts.py`, IPI-OBS-04): `stale` (no successful event pull for 30 minutes), `drift`, `reconcile_failed`, `circuit_open`, `auth_failed`, `destination`. Each is logged as `integrations.alert` and emailed to `INTEGRATIONS_ALERT_EMAILS` through the Brevo SMTP relay, at most once per hour per source and kind (`AlertNotice`); a mail failure never stops a sync. Runs stuck for 30 minutes are closed as `abandoned`; runs older than 180 days are deleted.
- **Reads for other modules.** `integrations/selectors.py` gives each product's snapshot and integration health with its data age; unknown is `None`, never zero. `POST /api/v1/products/<id>/refresh/` (admin only) queues the `integrations.refresh_source` task (meta when unchecked, events, incremental, activity and profile, as declared) and answers `202` at once; a queueing lock per source keeps one pending refresh. The request never calls a producer and the page keeps reading the replica; a busy or unavailable producer is left to the next tick.
- **Scope of this release.** Accounts, events and activity (the Mikairo pilot). Plans, subscriptions, payments, FX and revenue metrics come with the first product that sells (TerraCore).

## Design implementation

The `layouts/panel.html` shell is shared by the dashboard and all authenticated modules. It exposes the signed-in profile and a keyboard-accessible desktop sidebar collapse control. The TerraCore detail and opportunity form remain the reference compositions, now backed by persistent records and Django form validation. Standard form pages use the same labels, error treatment, focus rings, buttons, and tokens from the component library.

The panel uses the official public Lúmina W WebP logo from `https://www.luminaw.co/brand/logo.webp` in its interface and as the favicon. It is not duplicated in the repository, so brand updates on the public landing remain consistent in the panel.
