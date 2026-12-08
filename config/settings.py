import os
import json
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

from config.environment import database_from_url, env_bool, env_int, env_list

BASE_DIR = Path(__file__).resolve().parent.parent

# Environment standard (engineering-standards): APP_ENV is the only thing that says where the app runs, and
# every framework switch is derived from it. An unknown or missing value stops the app.
APP_ENV = os.environ.get("APP_ENV", "").strip()
if APP_ENV not in {"local", "dev", "stg", "prod"}:
    raise ImproperlyConfigured("APP_ENV must be local, dev, stg or prod.")
DEBUG = APP_ENV in {"local", "dev"}
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "").strip()
if not SECRET_KEY:
    if not DEBUG:
        raise ImproperlyConfigured("DJANGO_SECRET_KEY is required in stg and prod.")
    SECRET_KEY = "development-only-insecure-key"

ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS")
CSRF_TRUSTED_ORIGINS = env_list("DJANGO_CSRF_TRUSTED_ORIGINS")
INSTALLED_APPS = [
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles",
    "drf_spectacular", "drf_spectacular_sidecar",
    "django_otp", "django_otp.plugins.otp_totp", "axes", "rest_framework", "procrastinate.contrib.django", "os_ui", "governance", "work", "hub", "infra", "orchestration", "commercial", "projects", "finance", "engineering", "security", "design", "product_intel", "executive", "attention", "knowledgebase", "marketing", "support", "autonomy", "integrations", "public_api", "handbook", "notifications", "api",
]
MIDDLEWARE = [
    # First, so every answer (errors included) carries the request id of its log lines.
    "config.observability.RequestIdMiddleware",
    # Next, so every answer under /api/ is JSON whatever inner layer failed (api/middleware.py).
    "api.middleware.ApiErrorMiddleware",
    "django.middleware.security.SecurityMiddleware", "os_ui.middleware.ContentSecurityPolicyMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware", "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.locale.LocaleMiddleware",
    "django.middleware.common.CommonMiddleware", "django.middleware.csrf.CsrfViewMiddleware", "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware", "django_otp.middleware.OTPMiddleware", "os_ui.middleware.RequireMFAMiddleware",
    "os_ui.audit.AuditMiddleware", "api.offline.OfflineReplayMiddleware", "django.contrib.messages.middleware.MessageMiddleware",
    # django-axes must stay last so it can turn a lockout raised by any view into its lockout response.
    "axes.middleware.AxesMiddleware",
]
AUTHENTICATION_BACKENDS = ["axes.backends.AxesStandaloneBackend", "django.contrib.auth.backends.ModelBackend"]
ROOT_URLCONF = "config.urls"
TEMPLATES = [{"BACKEND": "django.template.backends.django.DjangoTemplates", "DIRS": [], "APP_DIRS": True, "OPTIONS": {"builtins": ["os_ui.templatetags.roles"], "context_processors": ["django.template.context_processors.request", "django.template.context_processors.i18n", "django.contrib.auth.context_processors.auth", "django.contrib.messages.context_processors.messages"]}}]
WSGI_APPLICATION = "config.wsgi.application"

database_url = os.environ.get("DATABASE_URL", "").strip()
if database_url:
    DATABASES = {"default": database_from_url(database_url, conn_max_age=env_int("DJANGO_CONN_MAX_AGE", 60))}
elif DEBUG:
    # SQLite only backs the test runner outside Compose; local and dev run PostgreSQL in Compose.
    DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3"}}
else:
    raise ImproperlyConfigured("DATABASE_URL is required in stg and prod.")
if DATABASES["default"]["ENGINE"].endswith("sqlite3"):
    # The job queue schema is PL/pgSQL; on SQLite the queue is only reachable through procrastinate's in-memory connector.
    MIGRATION_MODULES = {"procrastinate": None}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 12}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en"
LANGUAGES = [
    ("en", "English"),
    ("es", "Español"),
]
LOCALE_PATHS = [BASE_DIR / "locale"]
TIME_ZONE = "America/Bogota"
USE_I18N = True
USE_TZ = True
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {"staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"}}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
LOGIN_URL = "login"
LOGIN_REDIRECT_URL = "dashboard"
LOGOUT_REDIRECT_URL = "login"

# Every account must pass a TOTP second factor before it reaches any page (os_ui.middleware.RequireMFAMiddleware).
OTP_TOTP_ISSUER = "Lumina W OS"

# Login throttling. The lockout key is the username alone: behind Cloudflare and the edge proxy the client IP is
# either the proxy's or a spoofable header, so an IP-based key would lock everyone out or nobody.
AXES_FAILURE_LIMIT = env_int("DJANGO_LOGIN_FAILURE_LIMIT", 5)
AXES_COOLOFF_TIME = timedelta(minutes=env_int("DJANGO_LOGIN_COOLOFF_MINUTES", 15))
AXES_LOCKOUT_PARAMETERS = ["username"]
AXES_RESET_ON_SUCCESS = True
AXES_LOCKOUT_TEMPLATE = "registration/locked-out.html"

SESSION_COOKIE_AGE = env_int("DJANGO_SESSION_COOKIE_AGE", 8 * 60 * 60)
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_HTTPONLY = True
SECURE_REFERRER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"

if env_bool("DJANGO_TRUST_X_FORWARDED_PROTO"):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = env_bool("DJANGO_SECURE_SSL_REDIRECT")
SECURE_HSTS_SECONDS = env_int("DJANGO_SECURE_HSTS_SECONDS", 0)
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SILENCED_SYSTEM_CHECKS = [
    # The HSTS preload list only accepts apex domains, and the panel lives on a subdomain.
    "security.W021",
    # axes warns that a key without the IP can be dodged by rotating User-Agent or cookies; a username-only key uses neither.
    "axes.W006",
]

# The panel loads its logo from the public landing and nothing else from outside its own origin.
CONTENT_SECURITY_POLICY = "; ".join([
    "default-src 'self'",
    "img-src 'self' https://www.luminaw.co",
    "script-src 'self'",
    "style-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
])

# Product integrations (LW-STD-IPI 1.2.0). Lúmina OS signs one short-lived Ed25519 assertion per request;
# producers hold only the public key. Issuer and audiences carry the environment so stg never reaches prod.
INTEGRATIONS_ENVIRONMENT = os.environ.get("INTEGRATIONS_ENVIRONMENT", "dev").strip()
if INTEGRATIONS_ENVIRONMENT not in {"dev", "stg", "prod"}:
    raise ImproperlyConfigured("INTEGRATIONS_ENVIRONMENT must be dev, stg or prod.")
INTEGRATIONS_SIGNING_KEY = os.environ.get("INTEGRATIONS_SIGNING_KEY", "").strip()
INTEGRATIONS_SIGNING_KEY_ID = os.environ.get("INTEGRATIONS_SIGNING_KEY_ID", "").strip()
# The only hosts a producer base URL may point to (SSRF guard). Empty allows none, so no source can be pulled.
INTEGRATIONS_ALLOWED_HOSTS = [h.strip().lower() for h in os.environ.get("INTEGRATIONS_ALLOWED_HOSTS", "").split(",") if h.strip()]
# Local integration credentials are kept outside version control. Production uses environment variables.
if DEBUG and (BASE_DIR / ".env.integration.json").is_file():
    with (BASE_DIR / ".env.integration.json").open(encoding="utf-8") as local_env:
        local_integrations = json.load(local_env).get("integrations", {})
    INTEGRATIONS_SIGNING_KEY = INTEGRATIONS_SIGNING_KEY or local_integrations.get("signing_key", "")
    INTEGRATIONS_SIGNING_KEY_ID = INTEGRATIONS_SIGNING_KEY_ID or local_integrations.get("key_id", "")
    if not INTEGRATIONS_ALLOWED_HOSTS:
        INTEGRATIONS_ALLOWED_HOSTS = local_integrations.get("allowed_hosts", [])

# Integration alerts (IPI-OBS-04). Empty: alerts are only logged.
INTEGRATIONS_ALERT_EMAILS = [a.strip() for a in os.environ.get("INTEGRATIONS_ALERT_EMAILS", "").split(",") if a.strip()]

# Business OS providers. Every value is read from the environment; none is stored in the database.
GITHUB_APP_ID = os.environ.get("GITHUB_APP_ID", "").strip()
# PEM private key of the GitHub App; literal "\n" sequences are accepted for one-line env files.
GITHUB_APP_PRIVATE_KEY = os.environ.get("GITHUB_APP_PRIVATE_KEY", "").replace("\\n", "\n").strip()
GITHUB_APP_INSTALLATION_ID = os.environ.get("GITHUB_APP_INSTALLATION_ID", "").strip()
GITHUB_WEBHOOK_SECRET = os.environ.get("GITHUB_WEBHOOK_SECRET", "").strip()
# Client projects get their repositories from these dev-standards template repositories (owner/name, comma separated),
# created under GITHUB_PROJECT_OWNER (the organization the GitHub App is installed on).
GITHUB_PROJECT_TEMPLATES = [item.strip() for item in os.environ.get("GITHUB_PROJECT_TEMPLATES", "").split(",") if item.strip()]
GITHUB_PROJECT_OWNER = os.environ.get("GITHUB_PROJECT_OWNER", "").strip()
ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "").strip()
# Signs (HMAC-SHA256, X-Lumina-Signature) what marketing posts to a social account's publishing webhook. Empty: webhook publishing fails and nothing is sent.
MARKETING_WEBHOOK_SECRET = os.environ.get("MARKETING_WEBHOOK_SECRET", "").strip()
# Official TRM (pesos per US dollar), published daily by the Superintendencia Financiera on datos.gov.co. Empty disables the fetch.
TRM_SOURCE_URL = os.environ.get("TRM_SOURCE_URL", "https://www.datos.gov.co/resource/32sa-8pi3.json").strip()
VERCEL_TOKEN = os.environ.get("VERCEL_TOKEN", "").strip()
VERCEL_TEAM_ID = os.environ.get("VERCEL_TEAM_ID", "").strip()
CLOUDFLARE_API_TOKEN = os.environ.get("CLOUDFLARE_API_TOKEN", "").strip()
HOSTINGER_API_TOKEN = os.environ.get("HOSTINGER_API_TOKEN", "").strip()
# Recipients of the operations agent's daily briefing; empty keeps it in the OS only.
OS_BRIEFING_EMAILS = [a.strip() for a in os.environ.get("OS_BRIEFING_EMAILS", "").split(",") if a.strip()]

# Public catalog endpoints for luminaw-page. When set, callers must send Authorization: Bearer <token>.
PUBLIC_CATALOG_TOKEN = os.environ.get("PUBLIC_CATALOG_TOKEN", "").strip()

# Map exact landing origins to their public product slug. An empty map disables intake.
PUBLIC_LEAD_ORIGINS = json.loads(os.environ.get("PUBLIC_LEAD_ORIGINS", "{}"))
PUBLIC_LEAD_TURNSTILE_SECRET = os.environ.get("PUBLIC_LEAD_TURNSTILE_SECRET", "").strip()
PUBLIC_LEAD_TURNSTILE_VERIFY_URL = os.environ.get("PUBLIC_LEAD_TURNSTILE_VERIFY_URL", "").strip()
PUBLIC_LEAD_NOTIFICATION_EMAILS = env_list("PUBLIC_LEAD_NOTIFICATION_EMAILS")
# The sales agent writes to inbound leads as this sender; without it every email stays a draft for the owner.
SALES_FROM_EMAIL = os.environ.get("SALES_FROM_EMAIL", "").strip()
SALES_REPLY_TO = os.environ.get("SALES_REPLY_TO", "").strip()
SALES_SIGNATURE = os.environ.get("SALES_SIGNATURE", "").strip()
# Public base URL of this API, for the unsubscribe link in sales emails (for example https://os.luminaw.co).
OS_PUBLIC_URL = os.environ.get("OS_PUBLIC_URL", "").strip().rstrip("/")
# WhatsApp for the sales agent, through Bird (bird.com). The number is connected to Bird with coexistence, so it
# also stays in the WhatsApp Business app. Without the API key, the sending number and the webhook signing secret
# the webhook refuses every call and nothing is sent.
BIRD_API_KEY = os.environ.get("BIRD_API_KEY", "").strip()
BIRD_API_URL = os.environ.get("BIRD_API_URL", "https://us1.platform.bird.com").strip().rstrip("/")
BIRD_WEBHOOK_SECRET = os.environ.get("BIRD_WEBHOOK_SECRET", "").strip()
WHATSAPP_FROM_NUMBER = os.environ.get("WHATSAPP_FROM_NUMBER", "").strip()
# Web Push to the installed front (VAPID, RFC 8292). Nothing is sent until it is enabled with both keys and a
# contact subject; `python manage.py generate_vapid_keys` prints a key pair. Devices may only subscribe on these
# push services, so a subscription can never point the server at another host.
WEBPUSH_ENABLED = env_bool("WEBPUSH_ENABLED", False)
WEBPUSH_VAPID_PUBLIC_KEY = os.environ.get("WEBPUSH_VAPID_PUBLIC_KEY", "").strip()
WEBPUSH_VAPID_PRIVATE_KEY = os.environ.get("WEBPUSH_VAPID_PRIVATE_KEY", "").strip()
WEBPUSH_VAPID_SUBJECT = os.environ.get("WEBPUSH_VAPID_SUBJECT", "").strip()
WEBPUSH_ALLOWED_HOSTS = env_list("WEBPUSH_ALLOWED_HOSTS", "fcm.googleapis.com,*.push.services.mozilla.com,*.notify.windows.com,web.push.apple.com,*.push.apple.com")

# Internal panel API (/api/v1/) for luminaw-os-front. Session + CSRF + MFA + role permissions, JSON only.
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.SessionAuthentication",
        "api.authentication.AgentTokenAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "api.permissions.IsVerifiedOSUser",
    ],
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
    ],
    "DEFAULT_PARSER_CLASSES": [
        "rest_framework.parsers.JSONParser",
    ],
    "EXCEPTION_HANDLER": "api.exceptions.exception_handler",
    # Signed-out account recovery (api/recovery.py), per client address.
    "DEFAULT_THROTTLE_RATES": {"recovery": os.environ.get("DJANGO_RECOVERY_RATE", "10/hour")},
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
}

# OpenAPI reference for Lúmina W developers (/api/v1/docs/): staff with a verified MFA session only.
# Swagger UI assets come from the sidecar package, so the page loads nothing from outside the origin.
SPECTACULAR_SETTINGS = {
    "TITLE": "Lúmina OS internal API",
    "DESCRIPTION": "Panel API consumed by luminaw-os-front. Session + CSRF + TOTP MFA + role permissions.",
    "VERSION": "1.0.0",
    "SCHEMA_PATH_PREFIX": r"/api/v1",
    "SERVE_INCLUDE_SCHEMA": False,
    "SERVE_PERMISSIONS": ["api.permissions.IsLuminaDeveloper"],
    "SWAGGER_UI_DIST": "SIDECAR",
    "SWAGGER_UI_FAVICON_HREF": "SIDECAR",
    "REDOC_DIST": "SIDECAR",
    "ENUM_NAME_OVERRIDES": {
        "DepartmentEnum": "work.models.Department",
        "TaskStatusEnum": "work.models.Task.Status",
        "ObjectiveStatusEnum": "work.models.Objective.Status",
        "RunStatusEnum": "work.models.Run.Status",
        "PriorityEnum": "work.models.Priority",
        "SecurityAlertSeverityEnum": "hub.models.SecurityAlert.Severity",
        "IncidentSeverityEnum": "infra.models.Incident.Severity",
        "IncidentStatusEnum": "infra.models.Incident.Status",
        "VulnerabilityStatusEnum": "security.models.Vulnerability.Status",
        "SecurityAuditStatusEnum": "security.models.SecurityAudit.Status",
        "KnowledgeEntryKindEnum": "knowledgebase.models.Entry.Kind",
        "KnowledgeEntrySourceEnum": "knowledgebase.models.Entry.Source",
        "KnowledgeEvalCaseKindEnum": "knowledgebase.models.EvalCase.Kind",
        "KnowledgeEvalRunModeEnum": "knowledgebase.models.EvalRun.Mode",
        "ProjectMemberRoleEnum": "projects.models.Member.Role",
        "InvitableRoleEnum": "governance.models.Invitation.INVITABLE_CHOICES",
        "ImpactEnum": "engineering.models.TechDebt.Impact",
        "MarketingChannelEnum": "marketing.models.Channel",
        "SocialChannelEnum": "marketing.models.SOCIAL_CHANNEL_CHOICES",
        "TicketChannelEnum": "support.models.Ticket.Channel",
    },
}

# Outgoing email: the Brevo SMTP relay in production, with a key used by Lúmina OS only. Console when unset.
EMAIL_HOST = os.environ.get("EMAIL_HOST", "").strip()
EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend" if EMAIL_HOST else "django.core.mail.backends.console.EmailBackend"
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "").strip()
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "").strip()
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)
EMAIL_TIMEOUT = 10
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "Lúmina OS <no-reply@luminaw.co>").strip()
SERVER_EMAIL = DEFAULT_FROM_EMAIL

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"json": {"()": "config.observability.JsonFormatter"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "json"}},
    "root": {"handlers": ["console"], "level": os.environ.get("DJANGO_LOG_LEVEL", "INFO").upper()},
    "loggers": {
        "django.security": {"handlers": ["console"], "level": "WARNING", "propagate": False},
        "django.request": {"handlers": ["console"], "level": "WARNING", "propagate": False},
        # httpx logs every producer request at INFO; sync runs already record each pull.
        "httpx": {"handlers": ["console"], "level": "WARNING", "propagate": False},
    },
}
