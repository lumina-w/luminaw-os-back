"""Fictitious data for every module of a local or dev database (environment standard).

Every name, email and number here is invented: emails use the reserved example.com and example.co
domains, phones use the 555 range. Each module exposes ``seed(ctx)``; it creates its records only
when its first table is empty, so running ``manage.py seed`` again changes nothing.
"""
from dataclasses import dataclass, field

from django.utils import timezone


@dataclass
class SeedContext:
    owner: object
    now: object = field(default_factory=timezone.now)
    people: dict = field(default_factory=dict)
    clients: list = field(default_factory=list)
    products: list = field(default_factory=list)
    services: list = field(default_factory=list)


def seed_all(owner):
    from os_ui.seed_data import core

    ctx = SeedContext(owner=owner)
    core.seed(ctx)
    for name in MODULES:
        module = __import__(f"os_ui.seed_data.{name}", fromlist=["seed"])
        module.seed(ctx)
    return ctx


# Filled in dependency order: each module may read what the ones before it created.
MODULES = ["business", "operations_work", "platform", "growth"]
