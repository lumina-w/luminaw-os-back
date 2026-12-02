from enum import IntEnum
from functools import wraps

from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied


class Role(IntEnum):
    """Ordered access levels: each role can do everything the roles below it can."""

    VIEWER = 1  # reads every page
    ANALYST = 2  # also creates and edits clients, opportunities, relationships, links, tools and guides
    ADMIN = 3  # also edits the product and service catalogue and uses Django admin when staff


ROLE_GROUPS = {"os-viewer": Role.VIEWER, "os-analyst": Role.ANALYST, "os-admin": Role.ADMIN}


def role_of(user):
    """The highest role granted by the user's groups; superusers are admins. None means no access."""
    if not user.is_authenticated or not user.is_active:
        return None
    if user.is_superuser:
        return Role.ADMIN
    roles = [ROLE_GROUPS[name] for name in user.groups.filter(name__in=ROLE_GROUPS).values_list("name", flat=True)]
    return max(roles, default=None)


def role_required(minimum):
    def decorator(view):
        @login_required
        @wraps(view)
        def wrapped(request, *args, **kwargs):
            role = role_of(request.user)
            if role is None or role < minimum:
                raise PermissionDenied(f"This page needs the {minimum.name.lower()} role.")
            return view(request, *args, **kwargs)

        wrapped.required_role = minimum
        return wrapped

    return decorator
