from dataclasses import dataclass

from .roles import ALLOWED_SECTIONS, ROLE_GROUPS, OSRole, Section


@dataclass(frozen=True)
class Access:
    """Resolved access of one user. product_ids is None when every product is in scope."""

    role: OSRole
    sections: frozenset
    product_ids: frozenset | None

    @property
    def is_owner(self):
        return self.role == OSRole.OWNER

    @property
    def can_write(self):
        # Writes by Development and Commercial become approval requests in a later stage; until then only the owner writes.
        return self.is_owner

    def can_see(self, section):
        return section in self.sections

    def allows_product(self, product_id):
        return self.product_ids is None or product_id in self.product_ids

    def scope(self, queryset, field="pk", include_unassigned=False):
        """Limit a queryset to the products in scope; include_unassigned keeps rows with no product."""
        if self.product_ids is None:
            return queryset
        from django.db.models import Q

        condition = Q(**{f"{field}__in": self.product_ids})
        if include_unassigned:
            condition |= Q(**{f"{field}__isnull": True})
        return queryset.filter(condition)


def role_from_groups(user):
    names = set(user.groups.filter(name__in=ROLE_GROUPS).values_list("name", flat=True))
    for group, role in ROLE_GROUPS.items():  # dict order is the precedence: owner first
        if group in names:
            return role
    return None


def access_for(user):
    """The user's access, or None when they have no role. Superusers are owners."""
    if user is None or not user.is_authenticated or not user.is_active:
        return None
    cached = getattr(user, "_os_access", None)
    if cached is not None:
        return cached
    if user.is_superuser:
        role = OSRole.OWNER
    else:
        role = role_from_groups(user)
    if role is None:
        return None
    if role == OSRole.OWNER:
        access = Access(role=role, sections=frozenset(Section), product_ids=None)
    else:
        membership = _membership_of(user)
        if membership is None:
            access = Access(role=role, sections=frozenset(), product_ids=frozenset())
        else:
            granted = {Section(value) for value in membership.sections if value in Section.values}
            access = Access(
                role=role,
                sections=frozenset(granted & ALLOWED_SECTIONS[role]),
                product_ids=frozenset(membership.products.values_list("pk", flat=True)),
            )
    user._os_access = access
    return access


def _membership_of(user):
    from .models import Membership

    try:
        return user.os_membership
    except Membership.DoesNotExist:
        return None
