FROM node:20-bookworm-slim AS assets

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY os_ui/static/os_ui/css ./os_ui/static/os_ui/css
COPY os_ui/templates ./os_ui/templates
COPY tailwind.config.js ./
RUN npm run css:build

FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . ./
COPY --from=assets /app/os_ui/static/os_ui/css/app.css ./os_ui/static/os_ui/css/app.css
# collectstatic needs no secret or database, so only this build step uses the development fallback.
RUN DJANGO_DEBUG=true python manage.py collectstatic --noinput && chmod +x /app/entrypoint.sh \
    && useradd --uid 10001 --no-create-home --shell /usr/sbin/nologin app

USER app

EXPOSE 8000
CMD ["/app/entrypoint.sh"]
