import logging

from django.db.models import ProtectedError
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler

logger = logging.getLogger(__name__)


def exception_handler(exc, context):
    """Answer 409 when a delete is blocked by a PROTECT relation, instead of a 500."""
    if isinstance(exc, ProtectedError):
        return Response(
            {"detail": "This record is still referenced by other records.", "code": "protected"},
            status=status.HTTP_409_CONFLICT,
        )
    return drf_exception_handler(exc, context)


GENERIC_STATE_MESSAGE = "This action is not possible in the current state."
GENERIC_AGENT_MESSAGE = "The agent could not answer. See the run log for details."
GENERIC_GITHUB_MESSAGE = "GitHub refused the request. See the server log for details."

# Every message a domain error may show to the person. An exception's own text never reaches
# a response: it is matched against this list and only the listed constant is returned, so a
# new or dynamic message falls back to the generic one (api/tests_errors.py keeps it complete).
PUBLIC_ERROR_MESSAGES = (
    "A queue attempt that is running cannot be interrupted; it finishes on its own.",
    "A running attempt cannot be cancelled; wait for it to finish.",
    "ANTHROPIC_API_KEY is not set.",
    "All agents are paused.",
    "Assign the task to an agent first.",
    "Claude declined the request.",
    "No worker agent has this capability yet. Register one in AI agents.",
    "Only GitHub agents take dispatched issues; worker agents run from the queue.",
    "Only a draft objective, or one whose plan was not approved yet, can be planned.",
    "Only a failed automated task can be retried.",
    "Only a task to do or blocked can be started.",
    "Only an open task can be blocked.",
    "Only an open task for a person or agent can be dispatched.",
    "Set the agent's repository and label first.",
    "The Claude API could not be reached.",
    "The GitHub App is not configured.",
    "The agent reached its monthly budget.",
    "The answer was cut off or did not match the expected format.",
    "The per-run budget is too small for a useful answer.",
    "The queue runs this task; it cannot be moved by hand.",
    "There is no proposed plan to approve.",
    "This agent is paused.",
    "This agent is suspended.",
    "This run already finished.",
    "This task is already closed.",
    "This task waits for its dependencies.",
    "This task was already dispatched.",
)


def public_message(exc, fallback):
    """The listed message equal to the exception's text, or the fallback."""
    text = str(exc)
    return next((message for message in PUBLIC_ERROR_MESSAGES if message == text), fallback)


def domain_error(exc, code, http_status, fallback=GENERIC_STATE_MESSAGE):
    logger.info("Domain error %s: %s", code, exc)
    return Response({"detail": public_message(exc, fallback), "code": code}, status=http_status)


def github_error(exc):
    logger.warning("GitHub error: %s", exc)
    return Response({"detail": GENERIC_GITHUB_MESSAGE, "code": "github_error"}, status=status.HTTP_502_BAD_GATEWAY)
