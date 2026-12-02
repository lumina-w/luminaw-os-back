from functools import cache

from django import template
from django.urls import URLPattern, get_resolver

from os_ui.roles import role_of

register = template.Library()


@cache
def _required_roles():
    return {
        pattern.name: pattern.callback.required_role
        for pattern in get_resolver().url_patterns
        if isinstance(pattern, URLPattern) and pattern.name and hasattr(pattern.callback, "required_role")
    }


@register.filter
def allowed(url_name, user):
    """Whether the user's role opens the named URL, so pages hide controls that would answer 403."""
    required = _required_roles().get(url_name)
    if required is None:
        return True
    role = role_of(user)
    return role is not None and role >= required
