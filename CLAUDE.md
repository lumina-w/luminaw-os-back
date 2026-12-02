# CLAUDE.md

Lúmina W OS: private Django panel (server-rendered templates, Tailwind CSS) for Lúmina W products, services, clients, sales, tools and process guides. Deployed on Railway from `main` through the `Dockerfile`. It is the destination of the Lumina OS commercial integration (product data pulled from TerraCore, OKRoot and Mikairo internal APIs), so treat it as a system that will hold consolidated commercial data.

## Commands

```bash
export DJANGO_DEBUG=true                            # settings fail closed; without it the app needs a secret key and DATABASE_URL
python manage.py test os_ui -v 2                    # test suite (SQLite in-memory, no DATABASE_URL needed)
python manage.py check                              # system checks
python manage.py makemigrations --check --dry-run   # no missing migrations
npm run css:build                                   # Tailwind build into os_ui/static/os_ui/css/app.css
python manage.py load_portfolio_data                # idempotent catalogue seed, never in production
```

CI (`ci.yml` calling `product-ci.yml`) runs the test, check and makemigrations commands, `check --deploy --fail-level WARNING` with production-like settings, `npm ci && npm run css:build`, and gitleaks on every PR commit. A test key or secret must never appear as a literal in any commit, not only the final tree.

## Architecture

- `config/`: settings (environment-driven, see `.env.example`), URLs, WSGI. One settings module for every environment.
- `os_ui/`: the only app. `models.py` (catalogue, clients, opportunities, relationships, links, guides, `AuditEvent`), `forms.py` (validation and the transactional win flow), `views.py` (function views), `management/commands/` (`load_portfolio_data`, `reset_mfa`).
- Access: every panel view takes `@role_required(Role.X)` from `os_ui/roles.py` (viewer, analyst, admin); a test fails if a URL lacks it. Sign-in is password plus TOTP (`RequireMFAMiddleware`, django-otp), throttled by django-axes. `os_ui/audit.py` records sign-ins, writes and refusals.
- `os_ui/templates/`: Atomic Design (`atoms`, `molecules`, `organisms`, `layouts`, `pages`). Add a component at the lowest valid level, document it in `docs/components.md` and use the semantic tokens in `docs/design-tokens.md`, never raw colours.
- `docs/`: `architecture.md`, `operations.md` (deploy, backup, restore), `components.md`, `design-tokens.md`, `roadmap.md`. Keep them true when the code changes.

## Conventions

- Everything in the repo is in English. UI copy is English too.
- No em-dash (U+2014) anywhere.
- Every change ships with its test in `os_ui/tests.py` (Django `TestCase`).
- No credentials in the database or in Tool Links; the password manager is the system of record.

<!-- shared-git-flow:start -->

@.claude/shared-git-flow.md

<!-- shared-git-flow:end -->
