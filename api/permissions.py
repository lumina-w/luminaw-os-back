from rest_framework.permissions import SAFE_METHODS, BasePermission

from governance.access import access_for
from governance.models import AgentToken


class IsVerifiedOSUser(BasePermission):
    """Require an authenticated, MFA-verified user with an OS role."""

    message = "Authentication and MFA verification are required."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        # An agent proves itself with its token instead of a password and TOTP.
        agent_token = isinstance(request.auth, AgentToken)
        is_verified = getattr(user, "is_verified", None)
        if not agent_token and (not callable(is_verified) or not is_verified()):
            return False
        return access_for(user) is not None


class IsOwner(IsVerifiedOSUser):
    message = "Owner role required."

    def has_permission(self, request, view):
        return super().has_permission(request, view) and access_for(request.user).is_owner


class SectionPermission(IsVerifiedOSUser):
    """Reads need the view's section; writes need the owner, or a collaborator allowed to request changes there."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        access = access_for(request.user)
        if not access.can_see(view.section):
            return False
        return request.method in SAFE_METHODS or access.can_write or access.can_request(view.section)


class IsLuminaDeveloper(IsVerifiedOSUser):
    """API reference (schema, Swagger, ReDoc): Lúmina W developers, the staff flag on a verified OS user."""

    message = "The API reference is for Lúmina W developers."

    def has_permission(self, request, view):
        return super().has_permission(request, view) and request.user.is_staff
