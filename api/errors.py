"""Error answers that never echo exception text.

Domain errors (`TaskStateError`, `AgentRunError`) carry sentences written for people. The API only
returns a sentence when it is one of the catalogued ones below; anything else (a formatted message,
an upstream error) gets a fixed fallback, and the detail stays in the log or on the run.
`api/tests_errors.py` fails when a raise site uses a literal message missing from the catalog.
"""

import logging

from rest_framework import status
from rest_framework.response import Response

logger = logging.getLogger(__name__)

PUBLIC_MESSAGES = frozenset(
    {
        # work/engine.py
        "Only a task to do or blocked can be started.",
        "Only an open task can be blocked.",
        "This task is already closed.",
        "A running attempt cannot be cancelled; wait for it to finish.",
        "Only a failed automated task can be retried.",
        "The queue runs this task; it cannot be moved by hand.",
        "This task waits for its dependencies.",
        # hub/dispatch.py, hub/runs.py
        "Assign the task to an agent first.",
        "Only an open task for a person or agent can be dispatched.",
        "This task was already dispatched.",
        "Only GitHub agents take dispatched issues; worker agents run from the queue.",
        "Set the agent's repository and label first.",
        "The GitHub App is not configured.",
        "This run already finished.",
        "Choose the repository the agent works on.",
        "A queue attempt that is running cannot be interrupted; it finishes on its own.",
        # orchestration/orchestrator.py
        "Only a draft objective, or one whose plan was not approved yet, can be planned.",
        "There is no proposed plan to approve.",
        # commercial/services.py
        "A proposal that was sent or decided cannot be revised; create a new one.",
        "Only a draft proposal can be submitted for approval.",
        "Only a proposal waiting for approval can be approved.",
        "Only a proposal waiting for approval or approved can go back to draft.",
        "Only an approved proposal can be sent.",
        "Only a sent proposal can be accepted or rejected.",
        "This proposal is already closed.",
        "Only an active contract with a renewal date can be renewed.",
        # projects/services.py
        "This project is closed.",
        "Only a planned sprint can start.",
        "Close the active sprint first.",
        "A finished story stays where it was done.",
        "That sprint belongs to another project.",
        "Stories only go into a planned or active sprint.",
        "Only the active sprint goes to review.",
        "Review the sprint before its retrospective.",
        "Only a draft report can be approved.",
        "Only an approved report can be sent.",
        "A sent report cannot change.",
        "That repository template is not configured.",
        "Use letters, digits, dots, dashes or underscores for the repository name.",
        # finance/services.py
        "Only an expense waiting for approval can be approved or rejected.",
        "An expense is paid only after the owner approves it.",
        "Only a draft invoice can be issued.",
        "Only an issued invoice can be marked paid.",
        "A paid invoice cannot be voided; record a credit instead.",
        # engineering/services.py, api/engineering.py
        "This debt item is already planned or closed.",
        "Only a draft proposal can be decided.",
        "A decided proposal cannot be redrafted.",
        # infra/devops.py
        "This workflow is not approved for deploys.",
        "Only a request waiting for approval can be approved or rejected.",
        "The DevOps agent needs controlled execution (level 2) to deploy.",
        "GitHub did not accept the request. The GitHub App activity has the details.",
        # security/services.py
        "Only an open vulnerability can be started.",
        "This vulnerability is already closed.",
        "Explain why the risk is accepted or the finding is a false positive.",
        "Only a requested audit can be completed or cancelled.",
        "An access review is already open.",
        "This access review is already completed.",
        "Decide every entry before completing the review.",
        "This credential already has a rotation in progress.",
        "This rotation is already done.",
        # api/design.py
        "An approved review is final.",
        "Only a draft review can be approved.",
        # executive/services.py, api/executive.py
        "Only a decision to make can be decided.",
        "Write what was decided.",
        "Only a decided decision can be reversed.",
        "A computed KPI takes its values from the data.",
        # marketing/services.py
        "Only an idea, a draft, a rejected or a failed piece can be submitted.",
        "Write the piece before submitting it.",
        "Only a piece waiting for approval can be approved or rejected.",
        "Only an approved piece can be published.",
        "The publishing webhook must use HTTPS.",
        "MARKETING_WEBHOOK_SECRET is not set.",
        "Only an idea, a draft or a rejected piece can be drafted.",
        # support/services.py
        "A closed ticket takes no more messages; reopen it first.",
        "Only an open ticket can be resolved.",
        "Only a resolved ticket can be closed.",
        "Only a resolved or closed ticket can be reopened.",
        "This ticket is already linked to an engineering task.",
        "Only a bug or an incident goes to engineering.",
        "This cancellation is already closed.",
        "Link the cancellation to a product first.",
        "A cancellation closes as recovered or lost.",
        # knowledgebase/actions.py
        "The answer cited a source it was not given.",
        # orchestration/claude.py and governance.Agent.dispatch_block
        "The per-run budget is too small for a useful answer.",
        "No worker agent has this capability yet. Register one in AI agents.",
        "ANTHROPIC_API_KEY is not set.",
        "The agent reached its monthly budget.",
        "The agent reached its daily run limit.",
        # autonomy/services.py, autonomy/workflows.py
        "Promotions go to limited (3) or operational (4) autonomy.",
        "An agent rises one level at a time.",
        "This agent already has a promotion waiting for a decision.",
        "Only a requested promotion can be approved or rejected.",
        "The agent's level changed since the request; request it again.",
        "The agent is not eligible; explain why you approve it anyway.",
        "That workflow does not exist.",
        "A required input of the workflow is missing.",
        "That input of the workflow must be a number.",
        "That product does not exist.",
        "That cancellation does not exist.",
        "That project does not exist.",
        "All agents are paused.",
        "This agent is paused.",
        "This agent is suspended.",
        "The Claude API could not be reached.",
        "Claude declined the request.",
        "The answer was cut off or did not match the expected format.",
    }
)

STATE_FALLBACK = "This action is not allowed in the current state."
AGENT_FALLBACK = "The agent could not run. The run log has the details."
GITHUB_FAILED = "GitHub did not accept the request. The GitHub App activity has the details."


def public_detail(exc, fallback):
    text = str(exc)
    for message in PUBLIC_MESSAGES:
        if message == text:
            return message
    return fallback


def conflict(exc, code, fallback=STATE_FALLBACK):
    return Response({"detail": public_detail(exc, fallback), "code": code}, status=status.HTTP_409_CONFLICT)


def github_failed(exc):
    logger.warning("GitHub request failed: %s", exc)
    return Response({"detail": GITHUB_FAILED, "code": "github_error"}, status=status.HTTP_502_BAD_GATEWAY)
