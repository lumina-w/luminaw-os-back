"""GitHub App client. Reads repositories, pull requests (with review and merge state), issues, checks, workflow runs, security alerts and package.json;
writes only issues, labels and (from the virtual office) workflow run cancellation.

Credentials come from the environment: GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY (PEM) and GITHUB_APP_INSTALLATION_ID.
The installation token lives in memory only.
"""

import base64
import json
import logging
import time
from datetime import datetime, timezone as dt_timezone

import httpx
import jwt
from django.conf import settings

logger = logging.getLogger(__name__)

API = "https://api.github.com"
TIMEOUT = httpx.Timeout(15.0, connect=5.0)


class GitHubError(Exception):
    def __init__(self, message, status=None):
        super().__init__(message)
        self.status = status


class GitHubNotConfigured(GitHubError):
    pass


def configured():
    return bool(settings.GITHUB_APP_ID and settings.GITHUB_APP_PRIVATE_KEY and settings.GITHUB_APP_INSTALLATION_ID)


class GitHubClient:
    def __init__(self, transport=None):
        if not configured():
            raise GitHubNotConfigured("GitHub App credentials are not set.")
        self._http = httpx.Client(base_url=API, timeout=TIMEOUT, transport=transport, follow_redirects=False)
        self._token = None
        self._token_expires = 0.0
        self.rate_remaining = None
        self.rate_reset = None

    def close(self):
        self._http.close()

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()

    def _app_jwt(self):
        now = int(time.time())
        payload = {"iat": now - 60, "exp": now + 540, "iss": str(settings.GITHUB_APP_ID)}
        return jwt.encode(payload, settings.GITHUB_APP_PRIVATE_KEY, algorithm="RS256")

    def _installation_token(self):
        if self._token and time.time() < self._token_expires - 60:
            return self._token
        response = self._http.post(
            f"/app/installations/{settings.GITHUB_APP_INSTALLATION_ID}/access_tokens",
            headers={"Authorization": f"Bearer {self._app_jwt()}", "Accept": "application/vnd.github+json"},
        )
        if response.status_code != 201:
            raise GitHubError(f"Installation token refused ({response.status_code}).", response.status_code)
        body = response.json()
        self._token = body["token"]
        expires = datetime.fromisoformat(body["expires_at"].replace("Z", "+00:00"))
        self._token_expires = expires.timestamp()
        return self._token

    def request(self, method, path, *, params=None, payload=None, ok=(200,)):
        response = self._http.request(
            method,
            path,
            params=params,
            json=payload,
            headers={
                "Authorization": f"Bearer {self._installation_token()}",
                "Accept": "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28",
            },
        )
        remaining = response.headers.get("x-ratelimit-remaining")
        if remaining is not None and remaining.isdigit():
            self.rate_remaining = int(remaining)
        reset = response.headers.get("x-ratelimit-reset")
        if reset is not None and reset.isdigit():
            self.rate_reset = datetime.fromtimestamp(int(reset), tz=dt_timezone.utc)
        if response.status_code not in ok:
            raise GitHubError(f"{method} {path} answered {response.status_code}.", response.status_code)
        return response.json() if response.content else None

    def get(self, path, **params):
        return self.request("GET", path, params=params or None)

    # Reads

    def repositories(self):
        repos, page = [], 1
        while True:
            body = self.get("/installation/repositories", per_page=100, page=page)
            repos.extend(body.get("repositories", []))
            if len(repos) >= body.get("total_count", 0) or not body.get("repositories"):
                return repos
            page += 1

    def open_pulls(self, repo):
        return self.get(f"/repos/{repo}/pulls", state="open", per_page=100)

    def check_runs(self, repo, ref):
        return self.get(f"/repos/{repo}/commits/{ref}/check-runs", per_page=100).get("check_runs", [])

    def latest_release(self, repo):
        try:
            return self.get(f"/repos/{repo}/releases/latest")
        except GitHubError as exc:
            if exc.status == 404:
                return None
            raise

    def releases(self, repo, limit=30):
        return self.get(f"/repos/{repo}/releases", per_page=limit)

    def deployments(self, repo, limit=30):
        return self.get(f"/repos/{repo}/deployments", per_page=limit)

    def deployment_status(self, repo, deployment_id):
        """The latest status of a deployment, or None while it has none."""
        statuses = self.get(f"/repos/{repo}/deployments/{deployment_id}/statuses", per_page=1)
        return statuses[0] if statuses else None

    def alerts(self, repo, kind):
        """Open alerts of one kind; None when the feature is off or not visible to the app."""
        path = {"dependabot": "dependabot/alerts", "code_scanning": "code-scanning/alerts", "secret_scanning": "secret-scanning/alerts"}[kind]
        try:
            return self.get(f"/repos/{repo}/{path}", state="open", per_page=100)
        except GitHubError as exc:
            if exc.status in (403, 404):
                return None
            raise

    def package_json(self, repo):
        try:
            body = self.get(f"/repos/{repo}/contents/package.json")
        except GitHubError as exc:
            if exc.status == 404:
                return None
            raise
        try:
            return json.loads(base64.b64decode(body.get("content", "")).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return None

    def file_text(self, repo, path, ref=None):
        params = {"ref": ref} if ref else {}
        try:
            body = self.get(f"/repos/{repo}/contents/{path}", **params)
        except GitHubError as exc:
            if exc.status == 404:
                return None
            raise
        if not isinstance(body, dict) or body.get("type") != "file":
            return None
        return base64.b64decode(body.get("content", "")).decode("utf-8", errors="replace"), body.get("sha", "")

    def tree(self, repo, ref):
        body = self.get(f"/repos/{repo}/git/trees/{ref}", recursive="1")
        return [item["path"] for item in body.get("tree", []) if item.get("type") == "blob"]

    def graphql(self, query, variables):
        body = self.request("POST", "/graphql", payload={"query": query, "variables": variables})
        if not isinstance(body, dict) or body.get("data") is None:
            raise GitHubError("GraphQL query answered without data.")
        return body["data"]

    # Writes

    def create_issue(self, repo, title, body, labels=()):
        return self.request("POST", f"/repos/{repo}/issues", payload={"title": title, "body": body, "labels": list(labels)}, ok=(201,))

    def ensure_label(self, repo, name, color="5319e7"):
        try:
            self.request("POST", f"/repos/{repo}/labels", payload={"name": name, "color": color}, ok=(201,))
        except GitHubError as exc:
            if exc.status != 422:  # already exists
                raise

    def generate_from_template(self, template, owner, name, *, description="", private=True):
        """A new repository from a template repository (dev-standards)."""
        payload = {"owner": owner, "name": name, "description": description[:350], "private": private}
        return self.request("POST", f"/repos/{template}/generate", payload=payload, ok=(201,))

    def dispatch_workflow(self, repo, workflow, ref, inputs=None):
        """Start a workflow_dispatch run of one workflow file on a ref."""
        self.request("POST", f"/repos/{repo}/actions/workflows/{workflow}/dispatches", payload={"ref": ref, "inputs": inputs or {}}, ok=(204,))

    def create_comment(self, repo, number, body):
        """A comment on an issue or a pull request (GitHub serves both under /issues)."""
        return self.request("POST", f"/repos/{repo}/issues/{number}/comments", payload={"body": body}, ok=(201,))

    def workflow_run(self, repo, run_id):
        return self.get(f"/repos/{repo}/actions/runs/{run_id}")

    def cancel_workflow_run(self, repo, run_id):
        self.request("POST", f"/repos/{repo}/actions/runs/{run_id}/cancel", ok=(202,))


def parse_time(value):
    if not value:
        return None
    return datetime.fromisoformat(value.replace("Z", "+00:00"))

