from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone

from api.tests import APITestCaseBase
from attention import services
from attention.models import Snooze
from engineering.models import Deployment
from governance.models import Approval
from hub import details
from hub.models import Issue, PullRequest, Repository, SecurityAlert
from infra.models import Alert, Incident
from os_ui.models import Product, PublishState
from work.models import Task

User = get_user_model()
NOW = timezone.now()


def make_repo(name, product=None, **fields):
    return Repository.objects.create(full_name=f"lumina-w/{name}", html_url=f"https://github.com/lumina-w/{name}", product=product, **fields)


def make_pr(repo, number, **fields):
    defaults = {
        "title": f"PR {number}",
        "author": "luminaw-agents[bot]",
        "url": f"{repo.html_url}/pull/{number}",
        "base": "dev",
        "head": f"feature/{number}",
        "merge_state": "CLEAN",
        "checks_state": "SUCCESS",
        "opened_at": NOW - timedelta(hours=2),
        "updated_at": NOW - timedelta(hours=1),
    }
    defaults.update(fields)
    return PullRequest.objects.create(repository=repo, number=number, **defaults)


class GraphQLClient:
    def __init__(self, data):
        self.data, self.calls = data, []

    def graphql(self, query, variables):
        self.calls.append(variables)
        return self.data


class DetailsSyncTests(TestCase):
    def test_review_state_checks_and_open_issues_are_stored(self):
        repo = make_repo("okroot-back")
        make_pr(repo, 7, merge_state="", checks_state="")
        Issue.objects.create(repository=repo, number=99, title="Closed since", url="https://x.test/99", opened_at=NOW, updated_at=NOW)
        client = GraphQLClient(
            {
                "repository": {
                    "pullRequests": {
                        "nodes": [
                            {
                                "number": 7,
                                "headRefName": "feature/billing",
                                "reviewDecision": "REVIEW_REQUIRED",
                                "mergeStateStatus": "BLOCKED",
                                "autoMergeRequest": {"enabledAt": "2026-12-06T10:00:00Z"},
                                "labels": {"nodes": [{"name": "dev-agent"}]},
                                "reviewRequests": {"nodes": [{"requestedReviewer": {"__typename": "User", "login": "wavival"}}, {"requestedReviewer": {"__typename": "Team", "slug": "owners"}}]},
                                "commits": {"nodes": [{"commit": {"statusCheckRollup": {"state": "FAILURE"}}}]},
                            },
                            {"number": 8, "headRefName": "x", "commits": {"nodes": []}},
                        ]
                    },
                    "issues": {
                        "nodes": [
                            {
                                "number": 12,
                                "title": "Login fails",
                                "url": "https://github.com/lumina-w/okroot-back/issues/12",
                                "createdAt": "2026-12-05T10:00:00Z",
                                "updatedAt": "2026-12-06T10:00:00Z",
                                "author": {"login": "qa"},
                                "labels": {"nodes": [{"name": "bug"}, {"name": "priority:high"}]},
                                "assignees": {"nodes": [{"login": "dev"}]},
                            }
                        ]
                    },
                }
            }
        )
        self.assertEqual(details.sync_details(client, repo), 1)
        self.assertEqual(client.calls, [{"owner": "lumina-w", "name": "okroot-back"}])
        pr = PullRequest.objects.get()
        self.assertEqual(
            (pr.head, pr.review_decision, pr.merge_state, pr.checks_state, pr.requested_reviewers, pr.labels, pr.auto_merge),
            ("feature/billing", "REVIEW_REQUIRED", "BLOCKED", "FAILURE", ["wavival", "owners"], ["dev-agent"], True),
        )
        issue = Issue.objects.get()
        self.assertEqual((issue.number, issue.labels, issue.assignees, issue.author), (12, ["bug", "priority:high"], ["dev"], "qa"))


class PullRequestRuleTests(TestCase):
    def setUp(self):
        self.repo = make_repo("mikairo-back")

    def codes(self, pr):
        return [reason["code"] for reason in services.pull_request_reasons(pr, NOW)]

    def test_a_healthy_pull_request_needs_nothing(self):
        self.assertEqual(self.codes(make_pr(self.repo, 1)), [])

    def test_promotion_to_main_waits_for_the_owners_merge(self):
        self.assertEqual(self.codes(make_pr(self.repo, 2, base="main", head="stg")), ["promotion_to_main"])

    def test_review_failures_conflicts_and_dependency_updates_are_reported(self):
        pr = make_pr(self.repo, 3, review_decision="REVIEW_REQUIRED", requested_reviewers=["wavival"], checks_state="FAILURE", merge_state="DIRTY")
        self.assertEqual(self.codes(pr), ["review_required", "review_requested", "checks_failing", "conflict"])
        self.assertEqual(self.codes(make_pr(self.repo, 4, author="renovate[bot]")), ["dependency_update"])
        self.assertEqual(self.codes(make_pr(self.repo, 5, author="renovate[bot]", auto_merge=True)), [])
        self.assertEqual(self.codes(make_pr(self.repo, 6, merge_state="BEHIND")), ["behind"])

    def test_drafts_and_quiet_pull_requests_are_low(self):
        self.assertEqual(self.codes(make_pr(self.repo, 7, draft=True, review_decision="REVIEW_REQUIRED")), ["draft"])
        reasons = services.pull_request_reasons(make_pr(self.repo, 8, updated_at=NOW - timedelta(days=5)), NOW)
        self.assertEqual([(r["code"], r["severity"], r["params"]) for r in reasons], [("stale", "low", {"days": 5})])


class CollectTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.owner = User.objects.create_user(username="owner", is_superuser=True)
        self.okroot = Product.objects.create(name="OKroot", description="x", state=PublishState.ACTIVE)
        self.mikairo = Product.objects.create(name="Mi Kairo", description="x", state=PublishState.ACTIVE)
        okroot_back = make_repo("okroot-back", self.okroot, ci_status=Repository.CI.FAILURE, ci_branch="dev")
        mikairo_back = make_repo("mikairo-back", self.mikairo)
        make_pr(okroot_back, 1, review_decision="REVIEW_REQUIRED")
        make_pr(mikairo_back, 2, base="main", head="stg")
        make_pr(mikairo_back, 3)
        make_repo("old", archived=True, ci_status=Repository.CI.FAILURE)
        Issue.objects.create(repository=okroot_back, number=10, title="Crash", url="https://x.test/10", labels=["bug"], opened_at=NOW, updated_at=NOW)
        Issue.objects.create(repository=okroot_back, number=11, title="Idea", url="https://x.test/11", labels=["feature"], opened_at=NOW, updated_at=NOW)
        Issue.objects.create(repository=mikairo_back, number=12, title="Token leak", url="https://x.test/12", labels=["Security"], opened_at=NOW, updated_at=NOW)
        for external_id, environment, status, age in ((1, "production", "failure", 2), (2, "staging", "failure", 3), (3, "staging", "success", 1)):
            Deployment.objects.create(repository=mikairo_back, external_id=external_id, environment=environment, status=status, created_at=NOW - timedelta(hours=age), updated_at=NOW)
        for number, severity in ((1, "critical"), (2, "critical"), (3, "low")):
            SecurityAlert.objects.create(repository=okroot_back, kind="dependabot", number=number, severity=severity, summary=f"a{number}", url=f"https://x.test/a{number}", opened_at=NOW - timedelta(days=number))
        requester = User.objects.create_user(username="ana")
        Approval.objects.create(resource="clients", action="update", object_label="Finca Norte", requested_by=requester, product=self.okroot)
        Alert.objects.create(key="down:okroot", kind="downtime", severity="critical", title="okroot.co down", product=self.okroot)
        Alert.objects.create(key="old", kind="downtime", severity="high", title="Resolved", resolved_at=NOW)
        Incident.objects.create(title="Login outage", severity="sev2", created_by=self.owner, product=self.okroot)
        Task.objects.create(title="Renew certificate", assignee=self.owner, due_date=timezone.localdate(NOW) - timedelta(days=1))
        Task.objects.create(title="Waiting on vendor", assignee=self.owner, status=Task.Status.BLOCKED)
        Task.objects.create(title="Not yet due", assignee=self.owner, due_date=timezone.localdate(NOW) + timedelta(days=3))

    def keys(self, user, **filters):
        return [item.key for item in services.collect(user, now=NOW, **filters)]

    def test_owner_sees_every_area_ordered_by_severity_then_age(self):
        items = services.collect(self.owner, now=NOW)
        by_key = {item.key: item for item in items}
        self.assertEqual(
            set(by_key),
            {
                "pr:lumina-w/okroot-back#1:review_required",
                "pr:lumina-w/mikairo-back#2:promotion_to_main",
                "issue:lumina-w/okroot-back#10",
                "issue:lumina-w/mikairo-back#12",
                "ci:lumina-w/okroot-back",
                "deploy:lumina-w/mikairo-back:production:1",
                "alerts:lumina-w/okroot-back:critical",
                f"approval:{Approval.objects.get().pk}",
                f"alert:{Alert.objects.get(resolved_at=None).pk}",
                f"incident:{Incident.objects.get().pk}",
                f"task:{Task.objects.get(title='Renew certificate').pk}:task_overdue",
                f"task:{Task.objects.get(title='Waiting on vendor').pk}:task_blocked",
            },
        )
        severities = [item.severity for item in items]
        self.assertEqual(severities, sorted(severities, key=services.RANK.get))
        self.assertEqual(by_key["alerts:lumina-w/okroot-back:critical"].reasons[0]["params"], {"count": 2})
        self.assertEqual(by_key["issue:lumina-w/mikairo-back#12"].area, "security")
        self.assertEqual(by_key["deploy:lumina-w/mikairo-back:production:1"].severity, "critical")
        self.assertEqual(by_key["pr:lumina-w/mikairo-back#2:promotion_to_main"].product_name, "Mi Kairo")

    def test_filters_by_product_and_area(self):
        self.assertEqual(self.keys(self.owner, product_id=self.mikairo.pk, area="security"), ["issue:lumina-w/mikairo-back#12"])
        summary = services.summary(services.collect(self.owner, now=NOW))
        self.assertEqual(summary["total"], 12)
        self.assertEqual(summary["by_product"][-1]["id"], None)

    def test_a_developer_sees_only_engineering_of_their_products_and_their_own_tasks(self):
        dev = self._make_user("dev", "os-development", verified=False, products=[self.okroot], sections=["technical"])
        Task.objects.create(title="Mine", assignee=dev, status=Task.Status.BLOCKED)
        keys = self.keys(dev)
        self.assertTrue(keys)
        self.assertTrue(all(key.startswith(("pr:lumina-w/okroot-back", "issue:lumina-w/okroot-back", "ci:lumina-w/okroot-back", "alerts:lumina-w/okroot-back", "task:")) for key in keys), keys)
        self.assertEqual(len([key for key in keys if key.startswith("task:")]), 1)

    def test_a_commercial_member_sees_only_their_own_tasks(self):
        seller = self._make_user("seller", "os-commercial", verified=False, sections=["commercial"])
        self.assertEqual(self.keys(seller), [])

    def test_a_snoozed_item_is_hidden_until_its_time(self):
        key = "ci:lumina-w/okroot-back"
        Snooze.objects.create(user=self.owner, key=key, until=NOW + timedelta(hours=1))
        self.assertNotIn(key, self.keys(self.owner))
        snoozed = {item.key: item.snoozed_until for item in services.collect(self.owner, include_snoozed=True, now=NOW)}
        self.assertIsNotNone(snoozed[key])
        self.assertIn(key, [item.key for item in services.collect(self.owner, now=NOW + timedelta(hours=2))])


class AttentionAPITests(APITestCaseBase):
    def test_inbox_needs_a_verified_user(self):
        self.assertIn(self.client.get("/api/v1/attention/").status_code, (401, 403))

    def test_inbox_returns_counts_and_items_and_snooze_is_personal(self):
        owner = self._make_user("inbox_owner", "os-owner")
        repo = make_repo("terracore-back", self.product, ci_status=Repository.CI.FAILURE)
        make_pr(repo, 4, base="main", head="stg")
        body = self.client.get("/api/v1/attention/").json()
        self.assertEqual((body["total"], body["by_severity"]["high"], body["by_area"]["engineering"]), (2, 2, 2))
        self.assertEqual(body["by_product"], [{"id": self.product.pk, "name": "TerraCore", "count": 2}])
        first = body["items"][0]
        self.assertLessEqual({"key", "area", "kind", "severity", "action", "reasons", "url", "since"}, set(first))
        self.assertEqual(self.client.get("/api/v1/attention/", {"area": "nope"}).status_code, 400)
        self.assertEqual(self.client.get("/api/v1/attention/", {"product": self.product.pk + 1}).json()["total"], 0)

        key = "ci:lumina-w/terracore-back"
        response = self.client.post("/api/v1/attention/snooze/", {"key": key, "hours": 2}, content_type="application/json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Snooze.objects.get().user, owner)
        self.assertEqual(self.client.get("/api/v1/attention/").json()["total"], 1)
        self.assertEqual(self.client.get("/api/v1/attention/", {"include_snoozed": "true"}).json()["total"], 2)
        self.client.post("/api/v1/attention/snooze/", {"key": key, "hours": 0}, content_type="application/json")
        self.assertFalse(Snooze.objects.exists())
        self.assertEqual(self.client.post("/api/v1/attention/snooze/", {"key": key, "hours": 9999}, content_type="application/json").status_code, 400)
