"""The event bus. Modules publish here; the queue dispatches each stored event to the enabled triggers.

Events are written in the caller's transaction and dispatched later by `work.tick` (outbox), so publishing
never reaches the queue from a request and a rolled-back write publishes nothing.
"""

from django.utils import timezone

from work.models import Event

# Every event a module may publish, with what it means. Triggers can only subscribe to these.
CATALOG = {
    "deploy.requested": "A deploy or rollback waits for the owner's approval.",
    "deploy.dispatched": "The DevOps agent started an approved deploy or rollback workflow.",
    "task.completed": "A task was marked done.",
    "task.failed": "An automated task failed after its last attempt.",
    "task.overdue": "An open task passed its due date.",
    "objective.completed": "Every task of an objective is done.",
    "approval.requested": "A collaborator or agent requested a change.",
    "approval.approved": "The owner approved a requested change.",
    "approval.rejected": "The owner rejected a requested change.",
    "integrations.sync_failed": "A pull from a product source failed.",
    "agent.dispatched": "A task was dispatched to an agent.",
    "agent.run_finished": "An agent run finished (GitHub workflow or worker).",
    "github.pull_request_merged": "A pull request linked to a task was merged.",
    "objective.plan_proposed": "The orchestrator proposed a plan that waits for approval.",
    "objective.reported": "The orchestrator reported a finished objective to the owner.",
    "briefing.published": "The operations agent published the daily briefing.",
    "infra.alert_opened": "An operations alert opened (downtime, expiry, rotation, renewal, drift).",
    "proposal.submitted": "A proposal waits for the owner's approval before it is sent.",
    "proposal.approved": "The owner approved a proposal; it may be sent.",
    "proposal.accepted": "A client accepted a proposal.",
    "contract.renewal_due": "An active contract reached its renewal notice window.",
    "opportunity.won": "An opportunity was won.",
    "content.submitted": "A marketing piece waits for the owner's approval before it is published.",
    "content.published": "A marketing piece was published.",
    "ticket.created": "A customer opened a support ticket.",
    "ticket.sla_breached": "A support ticket missed its first answer or resolution deadline.",
    "customer.churn_risk_high": "A customer reached a high churn risk.",
    "customer.cancellation_reported": "A product reported a cancellation; the cancellation process started.",
    "customer.recovered": "A customer who canceled was recovered.",
    "agent.promotion_requested": "An agent's promotion to a higher autonomy level waits for the owner.",
    "agent.promoted": "The owner raised an agent's autonomy level.",
    "agent.autonomy_lowered": "An agent's autonomy went back down (expired, over budget or below its record, or by the owner).",
}


class UnknownEvent(ValueError):
    pass


def publish(name, *, source, payload=None, product=None, actor=None, instance=None, object_type=""):
    if name not in CATALOG:
        raise UnknownEvent(name)
    return Event.objects.create(
        name=name,
        source=source,
        payload=payload or {},
        product_id=getattr(product, "pk", product),
        actor=actor if getattr(actor, "is_authenticated", False) else None,
        object_type=object_type or (instance._meta.model_name if instance is not None else ""),
        object_id=getattr(instance, "pk", None),
    )


def dispatch(event, now=None):
    """Create one task per matching enabled trigger, then mark the event dispatched."""
    from work.engine import spawn
    from work.models import Trigger

    now = now or timezone.now()
    triggers = Trigger.objects.filter(enabled=True, event_name=event.name)
    created = []
    for trigger in triggers:
        if trigger.product_filter_id and trigger.product_filter_id != event.product_id:
            continue
        fields = trigger.task_fields()
        if fields["product"] is None:
            fields["product"] = event.product
        created.append(spawn(trigger=trigger, event=event, now=now, **fields))
        trigger.last_fired_at = now
        trigger.save(update_fields=["last_fired_at"])
    event.dispatched_at = now
    event.save(update_fields=["dispatched_at"])
    return created
