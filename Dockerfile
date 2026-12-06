# syntax=docker/dockerfile:1
# luminaw-os-back image.
# Stages (container dependencies standard, engineering-standards):
#   assets   Tailwind CSS build from package-lock.json
#   deps     Python dependencies from the hashed lockfile, nothing else
#   dev      deps plus the source; CI runs the Django checks and tests here
#   build    deps plus the source, the built CSS and collected static files
#   runtime  what staging and production run; the default target
# Dependencies install only here, when the image is built. A source change
# reuses the dependency layers; only a lockfile change reinstalls them.

FROM node:20-bookworm-slim@sha256:2cf067cfed83d5ea958367df9f966191a942351a2df77d6f0193e162b5febfc0 AS assets
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev
COPY os_ui/static/os_ui/css ./os_ui/static/os_ui/css
COPY os_ui/templates ./os_ui/templates
COPY tailwind.config.js ./
RUN npm run css:build

FROM python:3.11-slim@sha256:7032841967d07aa3353905945dc186901c89b6b319c61425f4439f677a4a8a34 AS deps
ENV PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /build
COPY requirements.txt ./
RUN --mount=type=cache,target=/root/.cache/pip \
    python -m venv /opt/venv \
    && /opt/venv/bin/pip install --require-hashes --no-deps -r requirements.txt

FROM deps AS dev
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH=/opt/venv/bin:$PATH
WORKDIR /app
# CI bind-mounts the checkout over /workspace; this copy only makes the
# image usable on its own.
COPY . .
CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]

FROM deps AS build
COPY . .
COPY --from=assets /app/os_ui/static/os_ui/css/app.css ./os_ui/static/os_ui/css/app.css
# collectstatic needs no secret or database, so only this build step uses the development fallback.
RUN DJANGO_DEBUG=true /opt/venv/bin/python manage.py collectstatic --noinput \
    && chmod +x entrypoint.sh

FROM python:3.11-slim@sha256:7032841967d07aa3353905945dc186901c89b6b319c61425f4439f677a4a8a34 AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH=/opt/venv/bin:$PATH
RUN useradd --uid 10001 --no-create-home --shell /usr/sbin/nologin app
WORKDIR /app
COPY --from=build /opt/venv /opt/venv
COPY --from=build /build /app
USER app
EXPOSE 8000
CMD ["/app/entrypoint.sh"]
