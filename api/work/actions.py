"""Deterministic actions the queue can run for a task. Each one receives the task and its params and
returns a JSON-safe result; raising marks the attempt failed and the engine retries it."""

from dataclasses import dataclass, field

from django.core.exceptions import ValidationError
from django.utils import timezone


class ActionError(Exception):
    """An expected failure, recorded on the run with its message."""


@dataclass(frozen=True)
class Param:
    kind: str  # "product", "int" or "str"
    label: str
    required: bool = True


@dataclass(frozen=True)
class Action:
    name: str
    label: str
    description: str
    run: object
    params: dict = field(default_factory=dict)


REGISTRY = {}


def register(name, *, label, description, params=None):
    def decorator(function):
        REGISTRY[name] = Action(name=name, label=label, description=description, run=function, params=params or {})
        return function

    return decorator


def validate_action(name, params):
    """Blank is a task for a person; otherwise the action must exist and its params must fit."""
    if not name:
        return
    action = REGISTRY.get(name)
    if action is None:
        raise ValidationError({"action": "Unknown action."})
    if not isinstance(params, dict):
        raise ValidationError({"params": "Must be an object."})
    errors = []
    for key, spec in action.params.items():
        value = params.get(key)
        if value in (None, ""):
            if spec.required:
                errors.append(f"{key}: required.")
            continue
        if spec.kind in ("product", "int") and (not isinstance(value, int) or isinstance(value, bool)):
            errors.append(f"{key}: must be an integer.")
        elif spec.kind == "product":
            from os_ui.models import Product

            if not Product.objects.filter(pk=value).exists():
                errors.append(f"{key}: unknown product.")
        elif spec.kind == "str" and not isinstance(value, str):
            errors.append(f"{key}: must be text.")
    unknown = set(params) - set(action.params)
    if unknown:
        errors.append(f"unknown params: {', '.join(sorted(unknown))}.")
    if errors:
        raise ValidationError({"params": errors})


@register(
    "integrations.refresh_product",
    label="Refresh product data",
    description="Pull the commercial data of a product from its enabled integration source.",
    params={"product": Param("product", "Product")},
)
def refresh_product(task, params):
    from integrations.client import ProducerError
    from integrations.models import ProductSource
    from integrations.sync import SourceBusy
    from integrations.tasks import pull

    source = ProductSource.objects.filter(product_id=params["product"], enabled=True).first()
    if source is None:
        raise ActionError("The product has no enabled integration source.")
    try:
        pull(source)
    except SourceBusy as exc:
        raise ActionError("The source is busy with another pull.") from exc
    except ProducerError as exc:
        raise ActionError(f"The producer answered {exc.code}.") from exc
    except OSError as exc:
        raise ActionError("The producer could not be reached.") from exc
    return {"source": source.slug}


@register(
    "work.check_overdue",
    label="Check overdue tasks",
    description="Publish task.overdue once for every open task past its due date.",
)
def check_overdue(task, params):
    from work.events import publish
    from work.models import Event, Task

    today = timezone.localdate()
    notified = Event.objects.filter(name="task.overdue", object_type="task").values("object_id")
    overdue = Task.objects.filter(status__in=Task.OPEN, due_date__lt=today).exclude(pk__in=notified)
    count = 0
    for item in overdue:
        publish("task.overdue", source="work", instance=item, product=item.product_id, payload={"title": item.title, "due_date": item.due_date.isoformat()})
        count += 1
    return {"overdue": count}
