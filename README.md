# Lúmina W OS

Private Django panel for managing Lúmina W products, web assets, services, clients, sales, tools, and internal processes. It uses PostgreSQL, Django templates, and Tailwind CSS.

## Local setup

Prerequisites: Python 3.11+, Node.js 20+, and PostgreSQL 15+.

```bash
createdb luminaw_os
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
npm ci
cp .env.example .env
export $(grep -v '^#' .env | xargs)
python manage.py migrate
python manage.py createsuperuser
python manage.py load_demo_data
npm run css:build
python manage.py runserver
```

`DATABASE_URL` is required for PostgreSQL, for example `postgresql://luminaw_os:change-me@127.0.0.1:5432/luminaw_os`. Set `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, and `DJANGO_ALLOWED_HOSTS` before deployment. The SQLite fallback exists only for isolated component development and automated tests.

Open `http://127.0.0.1:8000/login/`, sign in with the administrator account, then open:

- Home: `/`
- TerraCore detail: `/terracore/`
- Opportunity form: `/opportunities/new/`
- Component catalog: `/catalog/`

Use `npm run css:watch` in another terminal while editing templates.

## Application structure

```text
config/                         Django configuration and protected routes
os_ui/
  models.py                     Persistent Phase 0 data model
  forms.py                      Server-side validation and transactional win flow
  management/commands/          Idempotent fictional demo data
  templates/atoms/              Atomic controls and text
  templates/molecules/          Compact component compositions
  templates/organisms/          Reusable screen sections
  templates/layouts/            Shared authenticated panel shell
  templates/pages/              Module pages and reference screens
  static/os_ui/css/             Tailwind source and generated stylesheet
docs/                           Design system, architecture, and operations guides
```

Add a component at the lowest valid Atomic Design level, accept explicit include parameters, document it in `docs/components.md`, and add it to `/catalog/` if no product screen renders it. Do not introduce raw color values in components; use the semantic tokens documented in `docs/design-tokens.md`.

## Verification

```bash
python manage.py test os_ui -v 2
python manage.py check
npm run css:build
```

The test flow signs in, creates a TerraCore opportunity, verifies its same-day visibility on Home, marks it won twice, confirms one commercial relationship and product client entry, checks the administration link, reads a guide, and confirms protected read and write routes redirect without a session.

## Documentation

- `docs/design-tokens.md`: semantic colors, contrast, typography, spacing, and responsive rules.
- `docs/components.md`: Atomic Design component contracts and accessibility.
- `docs/architecture.md`: application architecture, data model, access control, and workflows.
- `docs/operations.md`: deployment, PostgreSQL backup, and restore procedures.
