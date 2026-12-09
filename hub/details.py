"""Review, merge and check state of open pull requests, and the open issues, read in one GraphQL query per repository.

The REST pull request list has no review decision, merge state or check rollup; GraphQL returns them all at once.
"""

from django.db import transaction

from hub import github
from hub.models import Issue, PullRequest

QUERY = """
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: OPEN, first: 100, orderBy: {field: UPDATED_AT, direction: DESC}) {
      nodes {
        number
        headRefName
        reviewDecision
        mergeStateStatus
        autoMergeRequest { enabledAt }
        labels(first: 20) { nodes { name } }
        reviewRequests(first: 10) {
          nodes { requestedReviewer { __typename ... on User { login } ... on Team { slug } ... on Bot { login } } }
        }
        commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }
      }
    }
    issues(states: OPEN, first: 100, orderBy: {field: UPDATED_AT, direction: DESC}) {
      nodes {
        number
        title
        url
        createdAt
        updatedAt
        author { login }
        labels(first: 20) { nodes { name } }
        assignees(first: 10) { nodes { login } }
      }
    }
  }
}
"""


def _names(connection, field):
    return [node[field] for node in (connection or {}).get("nodes") or [] if node and node.get(field)]


def _reviewer(node):
    reviewer = (node or {}).get("requestedReviewer") or {}
    return reviewer.get("login") or reviewer.get("slug") or ""


def _checks(node):
    commits = (node.get("commits") or {}).get("nodes") or []
    rollup = ((commits[0] or {}).get("commit") or {}).get("statusCheckRollup") if commits else None
    return (rollup or {}).get("state") or ""


def sync_details(client, repo):
    """Store the pull request state and the open issues of one repository; pull request rows come from the REST sync."""
    owner, name = repo.full_name.split("/", 1)
    data = (client.graphql(QUERY, {"owner": owner, "name": name}) or {}).get("repository") or {}
    pulls = (data.get("pullRequests") or {}).get("nodes") or []
    issues = (data.get("issues") or {}).get("nodes") or []
    with transaction.atomic():
        for node in pulls:
            PullRequest.objects.filter(repository=repo, number=node["number"]).update(
                head=(node.get("headRefName") or "")[:255],
                review_decision=node.get("reviewDecision") or "",
                merge_state=node.get("mergeStateStatus") or "",
                checks_state=_checks(node),
                requested_reviewers=[login for login in (_reviewer(item) for item in (node.get("reviewRequests") or {}).get("nodes") or []) if login],
                labels=_names(node.get("labels"), "name"),
                auto_merge=bool(node.get("autoMergeRequest")),
            )
        Issue.objects.filter(repository=repo).exclude(number__in=[node["number"] for node in issues]).delete()
        for node in issues:
            Issue.objects.update_or_create(
                repository=repo,
                number=node["number"],
                defaults={
                    "title": node["title"][:300],
                    "author": ((node.get("author") or {}).get("login") or "")[:100],
                    "url": node["url"],
                    "labels": _names(node.get("labels"), "name"),
                    "assignees": _names(node.get("assignees"), "login"),
                    "opened_at": github.parse_time(node["createdAt"]),
                    "updated_at": github.parse_time(node["updatedAt"]),
                },
            )
    return len(issues)
