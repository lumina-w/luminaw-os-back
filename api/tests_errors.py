import ast
from pathlib import Path

from django.conf import settings
from django.test import SimpleTestCase

from hub.github import GitHubError
from orchestration.claude import AgentRunError
from work.engine import TaskStateError

from api.errors import AGENT_FALLBACK, GITHUB_FAILED, PUBLIC_MESSAGES, STATE_FALLBACK, conflict, github_failed

DOMAIN_ERRORS = {"TaskStateError", "AgentRunError"}


def _literal_messages():
    """Every string literal raised as a domain error, plus the agent block reasons."""
    found = {}
    root = Path(settings.BASE_DIR)
    for path in root.rglob("*.py"):
        parts = set(path.relative_to(root).parts)
        if parts & {".venv", "tests", "migrations", "node_modules"} or path.name.startswith("tests"):
            continue
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.Raise) and isinstance(node.exc, ast.Call) and node.exc.args:
                func = node.exc.func
                name = func.attr if isinstance(func, ast.Attribute) else getattr(func, "id", "")
                arg = node.exc.args[0]
                if name in DOMAIN_ERRORS and isinstance(arg, ast.Constant) and isinstance(arg.value, str):
                    found[arg.value] = f"{path.relative_to(root)}:{node.lineno}"
    return found


class PublicErrorTests(SimpleTestCase):
    def test_every_literal_domain_message_is_catalogued(self):
        missing = {message: where for message, where in _literal_messages().items() if message not in PUBLIC_MESSAGES}
        self.assertEqual(missing, {}, "Add these messages to api/errors.PUBLIC_MESSAGES")

    def test_a_catalogued_message_reaches_the_client(self):
        response = conflict(TaskStateError("This task is already closed."), "invalid_state")
        self.assertEqual((response.status_code, response.data["detail"]), (409, "This task is already closed."))

    def test_an_uncatalogued_message_is_replaced(self):
        response = conflict(TaskStateError("Traceback: secret at /srv/app.py"), "invalid_state")
        self.assertEqual(response.data["detail"], STATE_FALLBACK)
        response = conflict(AgentRunError("Claude API answered 529."), "agent_unavailable", AGENT_FALLBACK)
        self.assertEqual(response.data["detail"], AGENT_FALLBACK)

    def test_github_failures_never_echo_the_upstream_text(self):
        with self.assertLogs("api.errors", level="WARNING"):
            response = github_failed(GitHubError("POST /repos/lumina-w/private/issues answered 422.", 422))
        self.assertEqual((response.status_code, response.data), (502, {"detail": GITHUB_FAILED, "code": "github_error"}))
