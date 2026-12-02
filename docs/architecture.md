# Phase 0 architecture

## Boundaries

Lúmina W OS is a server-rendered private panel. Django owns authentication, authorization, validation, transactions, and persistence. Tailwind CSS supplies the existing Atomic Design system. There is no external synchronization, billing, AI, automation, team management, or department-level permission model in this phase.

Every panel view declares a minimum role with `os_ui.roles.role_required`, which also requires a session; a test fails if a new URL forgets it. Roles come from Django groups and are ordered, each including the ones below it:

- `os-viewer`: reads every page.
- `os-analyst`: also creates and edits clients, opportunities (including marking them won), client relationships, external links, tools and process guides.
- `os-admin`: also creates and edits products and services.

Superusers count as `os-admin`. A signed-in user with none of these groups gets 403 on every page, so a new account has no access until an administrator adds it to a group in Django admin. Django session authentication uses the built-in user model and CSRF protection. `/login/` is the only public application page. Django admin also requires the staff flag.

`AuditEvent` is an append-only log, read-only in Django admin: every sign-in, failed sign-in and sign-out, every state-changing request (POST and other unsafe methods, with its response status) and every 403 refusal, each with the user and path. The same line goes to the application log.

Sign-in has two steps. After the password, `RequireMFAMiddleware` sends the user to `/login/verify/` for a TOTP code (django-otp), or to `/login/setup/` to enrol an authenticator app if they have none yet; no other page, Django admin included, opens until the code is accepted. Wrong codes are throttled per device by django-otp. Wrong passwords are throttled per username by django-axes: after `DJANGO_LOGIN_FAILURE_LIMIT` failures (default 5) the username is locked for `DJANGO_LOGIN_COOLOFF_MINUTES` (default 15) and every attempt answers 429. The key is the username alone because the client IP behind Cloudflare and Railway is either the proxy's or a spoofable header. The `next` parameter is followed only when it points to this host.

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

## Design implementation

The `layouts/panel.html` shell is shared by the dashboard and all authenticated modules. It exposes the signed-in profile and a keyboard-accessible desktop sidebar collapse control. The TerraCore detail and opportunity form remain the reference compositions, now backed by persistent records and Django form validation. Standard form pages use the same labels, error treatment, focus rings, buttons, and tokens from the component library.

The panel uses the official public Lúmina W WebP logo from `https://www.luminaw.co/brand/logo.webp` in its interface and as the favicon. It is not duplicated in the repository, so brand updates on the public landing remain consistent in the panel.
