from enum import IntEnum
from functools import wraps

from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied

from governance.access import access_for


class Role(IntEnum):
    """Ordered access levels: each role can do everything the roles below it can."""

    VIEWER = 1  # reads every page
    ANALYST = 2  # also creates and edits clients, opportunities, relationships, links, tools and guides
    ADMIN = 3  # also edits the product and service catalogue and uses Django admin when staff


def role_of(user):
    """The panel's access level. The panel is frozen and serves the owner only (governance roles); others use the React front."""
    access = access_for(user)
    return Role.ADMIN if access is not None and access.is_owner else None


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
