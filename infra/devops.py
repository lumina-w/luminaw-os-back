"""Deploys and rollbacks through approved workflows only. Production always waits for the owner's specific
approval; the DevOps agent dispatches only with controlled execution (autonomy level 2) or more."""

from django.db import transaction
from django.utils import timezone

from governance.access import access_for
from governance.models import Agent
from hub import github
from orchestration import claude
from work.actions import ActionError, Param, register
from work.engine import TaskStateError, spawn
from work.events import publish
from work.models import Department, Priority

from infra.models import DeployRequest, Environment

DEVOPS_LEVEL = Agent.Autonomy.CONTROLLED


def request_deploy(workflow, user, ref="", reason=""):
    if not workflow.active:
        raise TaskStateError("This workflow is not approved for deploys.")
    item = DeployRequest.objects.create(workflow=workflow, ref=(ref or workflow.default_ref or workflow.repository.default_branch)[:100], reason=reason, requested_by=user)
    if workflow.environment != Environment.PRODUCTION and access_for(user).is_owner:
        approve(item, user)
    else:
        publish("deploy.requested", source="infra", instance=item, product=workflow.repository.product_id, payload={"workflow": workflow.name, "environment": workflow.environment, "ref": item.ref})
    return item


def approve(item, user):
    if item.status != DeployRequest.Status.PENDING:
        raise TaskStateError("Only a request waiting for approval can be approved or rejected.")
    with transaction.atomic():
        workflow = item.workflow
        agent = claude.worker_agent("devops")
        item.status, item.approved_by, item.approved_at = DeployRequest.Status.APPROVED, user, timezone.now()
        item.task = spawn(
            title=f"{workflow.get_kind_display()} {workflow.repository.full_name} to {workflow.get_environment_display().lower()} ({item.ref})"[:200],
            description=item.reason, department=Department.OPERATIONS, product_id=workflow.repository.product_id,
            priority=Priority.HIGH if workflow.environment == Environment.PRODUCTION else Priority.MEDIUM,
            action="devops.dispatch", params={"request": item.pk}, created_by=user, assignee=agent.user if agent else None, max_attempts=1,
        )
        item.save(update_fields=["status", "approved_by", "approved_at", "task"])
    return item


def reject(item, user):
    if item.status != DeployRequest.Status.PENDING:
        raise TaskStateError("Only a request waiting for approval can be approved or rejected.")
    item.status, item.approved_by, item.approved_at = DeployRequest.Status.REJECTED, user, timezone.now()
    item.save(update_fields=["status", "approved_by", "approved_at"])
    return item


def _fail(item, message):
    item.status, item.error = DeployRequest.Status.FAILED, message[:300]
    item.save(update_fields=["status", "error"])
    raise ActionError(message)


@register(
    "devops.dispatch",
    label="Run an approved deploy or rollback (DevOps agent)",
    description="The DevOps agent starts the approved GitHub workflow of an approved deploy request.",
    params={"request": Param("int", "Deploy request id")},
)
def dispatch(task, params):
    item = DeployRequest.objects.select_related("workflow__repository").filter(pk=params["request"]).first()
    if item is None:
        raise ActionError("The deploy request no longer exists.")
    if item.status != DeployRequest.Status.APPROVED:
        raise ActionError("Only an approved request is dispatched.")
    workflow = item.workflow
    if not workflow.active:
        _fail(item, "This workflow is not approved for deploys.")
    agent = claude.worker_agent("devops")
    if agent is None:
        _fail(item, "No worker agent has this capability yet. Register one in AI agents.")
    blocked = agent.dispatch_block()
    if blocked:
        _fail(item, blocked)
    if agent.autonomy_level < DEVOPS_LEVEL:
        _fail(item, "The DevOps agent needs controlled execution (level 2) to deploy.")
    try:
        with github.GitHubClient() as client:
            client.dispatch_workflow(workflow.repository.full_name, workflow.workflow_file, item.ref, workflow.inputs)
    except Exception:  # noqa: BLE001  any failure leaves the request failed, never stuck as approved
        _fail(item, "GitHub did not accept the request. The GitHub App activity has the details.")
    item.status, item.dispatched_at = DeployRequest.Status.DISPATCHED, timezone.now()
    item.save(update_fields=["status", "dispatched_at"])
    publish("deploy.dispatched", source="infra", instance=item, product=workflow.repository.product_id, payload={"workflow": workflow.name, "environment": workflow.environment, "ref": item.ref})
    return {"request": item.pk, "workflow": workflow.workflow_file, "ref": item.ref}
