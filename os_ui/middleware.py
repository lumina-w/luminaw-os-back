from urllib.parse import urlencode

from django.conf import settings
from django.http import JsonResponse
from django.shortcuts import redirect
from django.urls import reverse
from django_otp import user_has_device


class ContentSecurityPolicyMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response.setdefault("Content-Security-Policy", settings.CONTENT_SECURITY_POLICY)
        response.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()")
        return response


class RequireMFAMiddleware:
    """Send a signed-in user who has not passed the second factor to verification, or to enrolment if they have no device."""

    OPEN_ROUTES = ("login", "logout", "mfa-setup", "mfa-verify")

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        user = request.user
        if user.is_authenticated and not user.is_verified() and not self._is_open(request.path):
            enrolled = user_has_device(user, confirmed=True)
            if request.path.startswith("/api/v1/"):
                return JsonResponse(
                    {
                        "detail": "MFA verification required.",
                        "code": "mfa_required",
                        "mfa_enrolled": enrolled,
                    },
                    status=403,
                )
            target = "mfa-verify" if enrolled else "mfa-setup"
            return redirect(f"{reverse(target)}?{urlencode({'next': request.get_full_path()})}")
        return self.get_response(request)

    def _is_open(self, path):
        if (
            path.startswith(f"/{settings.STATIC_URL.lstrip('/')}")
            or path.startswith("/api/public/v1/")
            or path.startswith("/api/v1/auth/")
            or path.startswith("/i18n/")
        ):
            return True
        return path in {reverse(name) for name in self.OPEN_ROUTES}
