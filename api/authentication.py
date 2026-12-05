from datetime import timedelta

from django.utils import timezone
from drf_spectacular.extensions import OpenApiAuthenticationExtension
from rest_framework import authentication, exceptions

from governance.models import AgentToken

LAST_USED_RESOLUTION = timedelta(minutes=1)


class AgentTokenAuthentication(authentication.BaseAuthentication):
    """`Authorization: Bearer los_...` for agents. Session users keep CSRF and TOTP; agents have neither."""

    keyword = "Bearer"

    def authenticate(self, request):
        header = authentication.get_authorization_header(request).decode("latin-1").split()
        if not header or header[0] != self.keyword:
            return None
        if len(header) != 2 or not header[1].startswith(AgentToken.PREFIX):
            raise exceptions.AuthenticationFailed("Invalid agent token.")
        token = AgentToken.find_usable(header[1])
        if token is None:
            raise exceptions.AuthenticationFailed("Invalid, revoked or suspended agent token.")
        now = timezone.now()
        if token.last_used_at is None or now - token.last_used_at > LAST_USED_RESOLUTION:
            AgentToken.objects.filter(pk=token.pk).update(last_used_at=now)
        return token.agent.user, token

    def authenticate_header(self, request):
        return self.keyword


class AgentTokenScheme(OpenApiAuthenticationExtension):
    target_class = "api.authentication.AgentTokenAuthentication"
    name = "agentToken"

    def get_security_definition(self, auto_schema):
        return {"type": "http", "scheme": "bearer", "description": "Agent API token (los_...), issued by the owner."}
