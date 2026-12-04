from rest_framework.permissions import SAFE_METHODS, BasePermission

from os_ui.roles import Role, role_of


class IsVerifiedOSUser(BasePermission):
    """Require an authenticated, MFA-verified user with an assigned OS role."""

    message = "Authentication and MFA verification are required."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        is_verified = getattr(user, "is_verified", None)
        if not callable(is_verified) or not is_verified():
            return False
        return role_of(user) is not None


class RoleBasedPermission(IsVerifiedOSUser):
    """Enforce read_role for SAFE_METHODS and write_role for mutating methods."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        role = role_of(request.user)
        if request.method in SAFE_METHODS:
            required = getattr(view, "read_role", Role.VIEWER)
        else:
            required = getattr(view, "write_role", Role.ADMIN)
        return role >= required


class IsLuminaDeveloper(IsVerifiedOSUser):
    """API reference (schema, Swagger, ReDoc): Lúmina W developers, the staff flag on a verified OS user."""

    message = "The API reference is for Lúmina W developers."

    def has_permission(self, request, view):
        return super().has_permission(request, view) and request.user.is_staff
