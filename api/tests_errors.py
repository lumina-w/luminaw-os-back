import ast
from pathlib import Path

from django.conf import settings
from django.test import SimpleTestCase

from api.exceptions import GENERIC_STATE_MESSAGE, PUBLIC_ERROR_MESSAGES, public_message
from work.engine import TaskStateError

DOMAIN_ERRORS = {"TaskStateError", "AgentRunError"}
SOURCE_DIRS = ("governance", "hub", "orchestration", "work")


def _literal_messages():
    """Constant messages raised as domain errors, failed runs or agent dispatch blocks."""
    found = set()
    for directory in SOURCE_DIRS:
        for path in (Path(settings.BASE_DIR) / directory).rglob("*.py"):
            if "tests" in path.parts or path.name.startswith("test"):
                continue
            tree = ast.parse(path.read_text())
            for node in ast.walk(tree):
                if isinstance(node, ast.Call) and node.args and isinstance(node.args[0], ast.Constant):
                    func = node.func
                    name = func.attr if isinstance(func, ast.Attribute) else getattr(func, "id", "")
                    if name in DOMAIN_ERRORS and isinstance(node.args[0].value, str):
                        found.add(node.args[0].value)
                if isinstance(node, ast.Call) and getattr(node.func, "id", "") == "_failed" and len(node.args) > 1:
                    if isinstance(node.args[1], ast.Constant):
                        found.add(node.args[1].value)
                if isinstance(node, ast.FunctionDef) and node.name == "dispatch_block":
                    for ret in ast.walk(node):
                        if isinstance(ret, ast.Return) and isinstance(ret.value, ast.Constant) and ret.value.value:
                            found.add(ret.value.value)
    return found


class PublicErrorMessageTests(SimpleTestCase):
    def test_every_constant_domain_message_is_public(self):
        missing = _literal_messages() - set(PUBLIC_ERROR_MESSAGES)
        self.assertFalse(missing, f"Add these messages to PUBLIC_ERROR_MESSAGES: {sorted(missing)}")

    def test_listed_message_is_returned(self):
        self.assertEqual(public_message(TaskStateError("This task is already closed."), GENERIC_STATE_MESSAGE), "This task is already closed.")

    def test_unlisted_text_never_reaches_the_response(self):
        self.assertEqual(public_message(TaskStateError("Traceback: secret at /srv/app.py"), GENERIC_STATE_MESSAGE), GENERIC_STATE_MESSAGE)
