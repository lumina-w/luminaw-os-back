"""Derived indicators computed by Lúmina OS from the replica (architecture section 7).

Only the indicators the pilot's facts support (accounts and activity). Each
value is stored with `DEFINITION_VERSION`; change the version whenever a
formula changes, so history is never rewritten silently.
"""

import hashlib
import json
from decimal import Decimal

from integrations.models import ExternalAccount, MetricSnapshot, SyncKind
from integrations.sync import source_today, tracked

DEFINITION_VERSION = 1


def _store(source, metric, day, value, inputs):
    digest = hashlib.sha256(json.dumps(inputs, sort_keys=True, default=str).encode()).hexdigest()
    MetricSnapshot.objects.update_or_create(
        source=source, metric=metric, date=day,
        defaults={"value": Decimal(value), "definition_version": DEFINITION_VERSION, "inputs_hash": digest},
    )


def compute_metrics(source):
    with tracked(source, SyncKind.METRICS) as run:
        registered = ExternalAccount.objects.filter(source=source, erased=False).exclude(status="deleted").count()
        _store(source, "registered_accounts", source_today(source), registered, {"registered": registered})
        run.records = 1
        latest = source.activity.order_by("-date").first()
        if latest is None:
            return
        inputs = {"date": latest.date, "dau": latest.active_users_1d, "wau": latest.active_users_7d, "mau": latest.active_users_30d, "new": latest.new_users}
        stickiness = Decimal(latest.active_users_1d) / latest.active_users_30d if latest.active_users_30d else Decimal(0)
        for metric, value in [
            ("daily_active_users", latest.active_users_1d),
            ("weekly_active_users", latest.active_users_7d),
            ("monthly_active_users", latest.active_users_30d),
            ("new_users", latest.new_users),
            ("stickiness_dau_mau", stickiness.quantize(Decimal("0.000001"))),
        ]:
            _store(source, metric, latest.date, value, inputs)
            run.records += 1
