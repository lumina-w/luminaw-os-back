"""Write the change log. Every write and decision of the API goes through record()."""

from django.utils.functional import Promise

from governance.access import is_agent
from governance.models import ChangeRecord

# Derived or bookkeeping fields that change on their own and are not decisions.
IGNORED_FIELDS = {"id", "created_at", "updated_at", "client_count", "relationship_count", "relationships", "clients", "is_open"}


def _plain(value):
    if isinstance(value, Promise):
        return str(value)
    if isinstance(value, dict):
        return {key: _plain(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_plain(item) for item in value]
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    return str(value)


def diff(before, after):
    """{field: {"before", "after"}} for every field whose value differs; a side may be None (create or delete)."""
    before, after = _plain(dict(before or {})), _plain(dict(after or {}))
    changes = {}
    for field in sorted(set(before) | set(after)):
        if field in IGNORED_FIELDS:
            continue
        if before.get(field) != after.get(field):
            changes[field] = {"before": before.get(field), "after": after.get(field)}
    return changes


def actor_label(user):
    if user is None or not getattr(user, "is_authenticated", False):
        return "anonymous"
    return user.email or user.get_username()


def record(user, action, object_type, *, instance=None, object_id=None, object_label="", before=None, after=None, product_id=None, approval=None, note=""):
    return ChangeRecord.objects.create(
        actor=user if getattr(user, "is_authenticated", False) else None,
        actor_label=actor_label(user)[:254],
        actor_kind="agent" if is_agent(user) else "human",
        action=action,
        object_type=object_type,
        object_id=object_id if object_id is not None else getattr(instance, "pk", None),
        object_label=(str(instance) if instance is not None else object_label)[:200],
        product_id=product_id,
        changes=diff(before, after),
        approval=approval,
        note=note,
    )


def product_of(resource, instance, data=None):
    """The product a record belongs to, for filtering the log by product."""
    if resource == "products" and instance is not None:
        return instance.pk
    if data and data.get("product"):
        return data["product"]
    return getattr(instance, "product_id", None)
