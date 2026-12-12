# syntax=docker/dockerfile:1
# luminaw api image. Built with the repository root as context
# (docker build --file api/Dockerfile .); api/Dockerfile.dockerignore keeps
# every other component out of it.
# Stages (container dependencies standard, engineering-standards):
#   assets   Tailwind CSS build from the root pnpm-lock.yaml (api production dependencies only)
#   deps     Python dependencies from uv.lock, nothing else
#   dev      deps plus uv and the source; local, CI checks and tests
#   build    deps plus the source, the built CSS and collected static files
#   runtime  what staging and production run; the default target
# Dependencies install only here, when the image is built. A source change
# reuses the dependency layers; only a manifest or lockfile change reinstalls
# them.
#
# PYTHON_VERSION and NODE_VERSION come from .python-version and .nvmrc
# (Compose and CI pass them). Base images are pinned by digest; a stage fails
# when its pinned image does not match the version file, so a version bump
# also needs a new digest.
ARG PYTHON_VERSION
ARG NODE_VERSION

FROM ghcr.io/astral-sh/uv:0.13.13@sha256:b22461f453ec935bce4a4c3f81f6a0b108868936a28d19ba268187a561bb27af AS uv

FROM node:${NODE_VERSION}-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS assets
ARG NODE_VERSION
RUN node -e 'const [v, want] = [process.versions.node, process.argv[1]]; if (v !== want && !v.startsWith(want + ".")) { console.error(`node image is ${v}, .nvmrc is ${want}`); process.exit(1) }' "${NODE_VERSION:?NODE_VERSION build argument is required}"
ENV COREPACK_HOME=/opt/corepack
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY api/package.json ./api/
# --prod leaves out the dev dependencies (the root git hooks and Turborepo,
# never needed in an image); --filter installs only what the api needs.
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    corepack enable && pnpm install --frozen-lockfile --prod --filter api
COPY api/os_ui/static/os_ui/css ./api/os_ui/static/os_ui/css
COPY api/os_ui/templates ./api/os_ui/templates
COPY api/tailwind.config.js ./api/
RUN pnpm --filter api run css:build

FROM python:${PYTHON_VERSION}-slim@sha256:7032841967d07aa3353905945dc186901c89b6b319c61425f4439f677a4a8a34 AS deps
ARG PYTHON_VERSION
RUN python -c 'import platform, sys; v, want = platform.python_version(), sys.argv[1]; sys.exit(0 if v == want or v.startswith(want + ".") else f"python image is {v}, .python-version is {want}")' "${PYTHON_VERSION:?PYTHON_VERSION build argument is required}"
ENV UV_PROJECT_ENVIRONMENT=/opt/venv \
    UV_PYTHON_DOWNLOADS=never \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy
WORKDIR /build
COPY api/pyproject.toml api/uv.lock api/.python-version ./
RUN --mount=from=uv,source=/uv,target=/bin/uv \
    --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev --no-install-project

FROM deps AS dev
COPY --from=uv /uv /usr/local/bin/uv
# git and jq: .devcontainer/install-standards.sh installs the
# engineering-standards git and Claude Code hooks from the dev container.
RUN apt-get update \
    && apt-get install --yes --no-install-recommends git jq \
    && rm -rf /var/lib/apt/lists/*
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-install-project
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH=/opt/venv/bin:$PATH
WORKDIR /app
# Compose and CI bind-mount the checkout over this copy; it only makes the
# image usable on its own. The virtualenv stays in /opt/venv, outside the mount.
COPY api/ .
CMD ["python", "manage.py", "runserver", "0.0.0.0:8001"]

FROM deps AS build
COPY api/ .
COPY --from=assets /app/api/os_ui/static/os_ui/css/app.css ./os_ui/static/os_ui/css/app.css
# collectstatic needs no secret or database, so only this build step runs as `local`.
RUN APP_ENV=local /opt/venv/bin/python manage.py collectstatic --noinput \
    && chmod +x entrypoint.sh

FROM python:${PYTHON_VERSION}-slim@sha256:7032841967d07aa3353905945dc186901c89b6b319c61425f4439f677a4a8a34 AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH=/opt/venv/bin:$PATH
# The base image's own pip, setuptools and wheel are not used at runtime (the
# app runs from /opt/venv) and their vendored packages carry HIGH CVEs.
# The pinned base can lag behind Debian security fixes; upgrading its packages
# here keeps the runtime image clear of fixed CVEs (glibc CVE-2026-136270).
RUN apt-get update \
    && apt-get upgrade --yes --no-install-recommends \
    && rm -rf /var/lib/apt/lists/* \
    && python -m pip uninstall --yes --quiet pip setuptools wheel \
    && groupadd --system --gid 10001 app \
    && useradd --system --uid 10001 --gid app --no-create-home --shell /usr/sbin/nologin app
WORKDIR /app
# Owned by root: the app user can read the code and the virtualenv, not
# change them.
COPY --from=build /opt/venv /opt/venv
COPY --from=build /build /app
USER app
EXPOSE 8000
# Production settings answer only DJANGO_ALLOWED_HOSTS and redirect plain
# HTTP, so the probe sends the first allowed host and the proxy's HTTPS header.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD ["python", "-c", "import os, urllib.request; host = os.environ.get('DJANGO_ALLOWED_HOSTS', 'localhost').split(',')[0].strip().lstrip('.') or 'localhost'; urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:' + os.environ.get('PORT', '8000') + '/api/v1/health/', headers={'Host': host, 'X-Forwarded-Proto': 'https'}), timeout=4)"]
CMD ["/app/entrypoint.sh"]
