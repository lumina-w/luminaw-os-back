import logging

from django.contrib.auth.signals import user_logged_in, user_logged_out, user_login_failed
from django.dispatch import receiver
from django.urls import reverse

from os_ui.models import AuditEvent

logger = logging.getLogger(__name__)
SAFE_METHODS = {"GET", "HEAD", "OPTIONS", "TRACE"}


def record(action, request=None, user=None, username="", status_code=None, path=""):
    user = user if user is not None and user.is_authenticated else None
    event = AuditEvent.objects.create(
        action=action,
        user=user,
        username=(user.get_username() if user else username)[:150],
        method=(getattr(request, "method", None) or "")[:8],
        path=(getattr(request, "path", None) or path)[:512],
        status_code=status_code,
    )
    logger.info("audit action=%s user=%s method=%s path=%s status=%s", event.action, event.username, event.method, event.path, event.status_code)
    return event


class AuditMiddleware:
    """Record every state-changing request and every refusal made to a signed-in user."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        user = getattr(request, "user", None)
        if user is not None and user.is_authenticated:
            if response.status_code == 403:
                record(AuditEvent.Action.DENIED, request, user, status_code=403)
            elif request.method not in SAFE_METHODS and request.path not in self._auth_paths():
                record(AuditEvent.Action.WRITE, request, user, status_code=response.status_code)
            elif request.path.startswith(self._account_data_paths()):
                record(AuditEvent.Action.ACCOUNT_DATA, request, user, status_code=response.status_code)
        return response

    @staticmethod
    def _account_data_paths():
        # IPI-LOS-09: every staff read of replicated account-level data is logged.
        return tuple(reverse(f"admin:integrations_{model}_changelist") for model in ("externalaccount", "commercialevent"))

    @staticmethod
    def _auth_paths():
        # Sign-in steps have their own events (signals); a POST there is not a data change.
        paths = {reverse(name) for name in ("login", "logout", "mfa-setup", "mfa-verify")}
        paths.update({"/api/v1/auth/login/", "/api/v1/auth/logout/", "/api/v1/auth/mfa/setup/", "/api/v1/auth/mfa/verify/"})
        return paths


@receiver(user_logged_in)
def audit_login(sender, request, user, **kwargs):
    record(AuditEvent.Action.LOGIN, request, user)
    if request is not None and hasattr(request, "session"):
        from governance.sessions import remember

        remember(request, user)


@receiver(user_logged_out)
def audit_logout(sender, request, user, **kwargs):
    record(AuditEvent.Action.LOGOUT, request, user)


@receiver(user_login_failed)
def audit_login_failed(sender, credentials, request=None, **kwargs):
    record(AuditEvent.Action.LOGIN_FAILED, request, username=str(credentials.get("username", "")))
