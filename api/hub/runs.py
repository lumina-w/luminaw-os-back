"""Operator actions on a run from the virtual office: cancel it or add instructions."""

from django.utils import timezone

from work import engine
from work.models import Run, Task

from hub import github


def cancel(run, user, client_factory=github.GitHubClient):
    if run.status in Run.FINISHED:
        raise engine.TaskStateError("This run already finished.")
    if run.source == Run.Source.QUEUE:
        if run.task_id and run.task.status == Task.Status.QUEUED:
            engine.cancel(run.task, user)
            run.status, run.finished_at = Run.Status.CANCELLED, timezone.now()
            run.save(update_fields=["status", "finished_at"])
            return run
        raise engine.TaskStateError("A queue attempt that is running cannot be interrupted; it finishes on its own.")
    if run.source == Run.Source.GITHUB and run.external_id:
        repo = (run.output or {}).get("repository", "")
        if not repo or not github.configured():
            raise engine.TaskStateError("The GitHub App is not configured.")
        with client_factory() as client:
            client.cancel_workflow_run(repo, run.external_id)
        run.cancel_requested = True
        run.save(update_fields=["cancel_requested"])
        return run
    # A dispatch still waiting for its workflow, or a worker run: the worker stops at its next step.
    run.cancel_requested = True
    if run.source == Run.Source.GITHUB or run.status == Run.Status.QUEUED:
        run.status, run.finished_at = Run.Status.CANCELLED, timezone.now()
    run.save(update_fields=["cancel_requested", "status", "finished_at"])
    return run


def intervene(run, user, text, client_factory=None):
    """Record the instruction and, for a GitHub run, post it where the agent reads it.

    The dev agent listens to `@claude` comments on its pull request, so the comment goes to the pull request
    once there is one and to the dispatched issue before that.
    """
    if run.status in Run.FINISHED:
        raise engine.TaskStateError("This run already finished.")
    name = user.get_full_name().strip() or user.email or user.get_username()
    entry = {"by": name, "at": timezone.now().isoformat(), "text": text}
    output = run.output or {}
    repo, number = output.get("repository", ""), output.get("pull_request") or output.get("issue")
    if run.source == Run.Source.GITHUB and repo and number and github.configured():
        with (client_factory or github.GitHubClient)() as client:
            client.create_comment(repo, number, f"@claude {text}\n\n_Sent from Lúmina OS by {name}._")
        entry["posted_to"] = f"{repo}#{number}"
    run.interventions = list(run.interventions) + [entry]
    run.save(update_fields=["interventions"])
    return run
