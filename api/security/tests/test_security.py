from datetime import date, timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone

from engineering.tests.test_engineering import GITHUB, PlatformBase
from governance.models import Agent
from hub.models import Dependency, Integration, SecurityAlert
from hub.tests.test_hub import FakeGitHub
from infra.alerts import raise_alert
from infra.models import Alert, Credential, IncidentEvent
from orchestration.tests.test_orchestration import worker
from security import services
from security.models import LegalNotice, SecretRotation, Vulnerability
from work.models import Task

User = get_user_model()
JSON = "application/json"


class VulnerabilityTests(PlatformBase):
    def alert(self, number=3, severity="critical"):
        return SecurityAlert.objects.create(repository=self.repo, kind="dependabot", number=number, severity=severity, summary="Prototype pollution", url="https://github.com/x/1", opened_at=timezone.now() - timedelta(days=10))

    def test_github_alerts_open_vulnerabilities_with_a_deadline_and_close_with_them(self):
        alert = self.alert()
        self.assertEqual(services.sync_from_github(), 1)
        item = Vulnerability.objects.get()
        self.assertEqual((item.source, item.severity, item.product_id, item.owner, item.due_on), ("github", "critical", self.product.pk, self.owner, timezone.localdate(alert.opened_at) + timedelta(days=7)))
        services.check_deadlines()
        self.assertEqual(Alert.objects.filter(kind="vulnerability", resolved_at=None).count(), 1)
        self.assertEqual(self.client.get("/api/v1/security/overview/").json()["overdue_vulnerabilities"], 1)
        alert.delete()
        services.sync_from_github()
        item.refresh_from_db()
        self.assertEqual((item.status, item.resolution), ("fixed", "Closed on GitHub."))
        self.assertEqual(Alert.objects.filter(kind="vulnerability", resolved_at=None).count(), 0)

    def test_a_reported_vulnerability_is_fixed_through_a_task_or_closed_with_a_reason(self):
        created = self.post("/api/v1/security/vulnerabilities/", {"title": "IDOR on invoices", "severity": "high", "product": self.product.pk, "status": "fixed"}).json()
        self.assertEqual((created["status"], created["due_on"]), ("open", (timezone.localdate() + timedelta(days=30)).isoformat()))
        started = self.post(f"/api/v1/security/vulnerabilities/{created['id']}/start/").json()
        task = Task.objects.get(pk=started["task"])
        self.assertEqual((started["status"], task.priority, task.due_date.isoformat()), ("in_progress", "high", created["due_on"]))
        other = self.post("/api/v1/security/vulnerabilities/", {"title": "Old header", "severity": "low"}).json()
        self.assertEqual(self.post(f"/api/v1/security/vulnerabilities/{other['id']}/accept-risk/").status_code, 409)
        self.assertEqual(self.post(f"/api/v1/security/vulnerabilities/{other['id']}/accept-risk/", {"resolution": "Internal only"}).json()["status"], "accepted")
        self.assertEqual(len(self.client.get("/api/v1/security/vulnerabilities/?open=true").json()), 1)

    def test_a_salesperson_sees_no_security(self):
        self.login(self.seller)
        self.assertEqual(self.client.get("/api/v1/security/vulnerabilities/").status_code, 403)


@override_settings(**GITHUB)
class AuditAndPolicyTests(PlatformBase):
    def test_a_sast_audit_goes_to_the_appsec_agent_as_a_labelled_issue(self):
        user = User.objects.create_user(username="agent-appsec")
        Agent.objects.create(user=user, name="AppSec", runtime="github", capability="appsec", github_label="testing-sec-ready", github_repository="lumina-w/agents", created_by=self.owner)
        fake = FakeGitHub()
        with mock.patch("security.services.github.GitHubClient", return_value=fake):
            created = self.post("/api/v1/security/audits/", {"kind": "sast", "repository": self.repo.pk, "scope": "Billing module"})
        self.assertEqual(created.status_code, 201)
        body = created.json()
        self.assertEqual((fake.issues[0]["repo"], fake.issues[0]["labels"], body["product"]), ("lumina-w/okroot-back", ["testing-sec-ready"], self.product.pk))
        self.assertEqual(Task.objects.get(pk=body["task"]).assignee, user)
        self.assertEqual(self.post("/api/v1/security/audits/", {"kind": "dast"}).status_code, 400)
        done = self.post(f"/api/v1/security/audits/{body['id']}/complete/", {"summary": "Two findings"}).json()
        self.assertEqual(done["status"], "completed")
        self.assertEqual(self.post(f"/api/v1/security/audits/{body['id']}/cancel/").status_code, 409)

    def test_a_manual_review_is_a_task_for_the_owner(self):
        body = self.post("/api/v1/security/audits/", {"kind": "review", "product": self.product.pk, "scope": "Login"}).json()
        self.assertEqual((Task.objects.get(pk=body["task"]).assignee, body["issue_url"]), (self.owner, ""))

    def test_the_dependency_policy_flags_banned_and_outdated_packages(self):
        Dependency.objects.create(repository=self.repo, name="left-pad", version="1.0.0")
        Dependency.objects.create(repository=self.repo, name="django", version="5.1.0")
        self.assertEqual(self.post("/api/v1/security/dependency-rules/", {"package": "left-pad", "kind": "banned", "reason": "Unmaintained"}).status_code, 201)
        self.assertEqual(self.post("/api/v1/security/dependency-rules/", {"package": "django", "kind": "minimum"}).status_code, 400)
        self.post("/api/v1/security/dependency-rules/", {"package": "django", "kind": "minimum", "minimum_version": "5.2.0"})
        rows = self.client.get("/api/v1/security/dependency-rules/violations/").json()
        self.assertEqual(sorted(row["package"] for row in rows), ["django", "left-pad"])
        services.check_dependency_policy()
        self.assertEqual(Alert.objects.filter(key__startswith="dependency-policy:", resolved_at=None).count(), 2)
        Dependency.objects.filter(name="django").update(version="5.2.1")
        Dependency.objects.filter(name="left-pad").delete()
        services.check_dependency_policy()
        self.assertEqual(Alert.objects.filter(key__startswith="dependency-policy:", resolved_at=None).count(), 0)


class AccessAndSecretsTests(PlatformBase):
    def test_an_access_review_decides_every_principal_and_applies_revokes(self):
        agent = worker(self.owner, "Finance", "finance")
        Integration.objects.create(name="Vercel", kind="vercel", scopes=["deployments:read"])
        services.check_access_review()
        self.assertTrue(Alert.objects.filter(key="access-review", resolved_at=None).exists())
        review = self.post("/api/v1/security/access-reviews/").json()
        self.assertEqual(self.post("/api/v1/security/access-reviews/").status_code, 409)
        labels = {(item["subject"], item["label"]) for item in review["items"]}
        self.assertTrue({("agent", "Finance"), ("integration", "Vercel")} <= labels)
        self.assertNotIn(self.owner.pk, {item["subject_id"] for item in review["items"] if item["subject"] == "person"})
        self.assertFalse(Alert.objects.filter(key="access-review", resolved_at=None).exists())
        self.assertEqual(self.post(f"/api/v1/security/access-reviews/{review['id']}/complete/").status_code, 409)
        for item in review["items"]:
            revoke = item["label"] in ("Finance", "Vercel") or (item["subject"] == "person" and item["subject_id"] == self.seller.pk)
            self.client.patch(f"/api/v1/security/access-review-items/{item['id']}/", {"decision": "revoke" if revoke else "keep"}, content_type=JSON)
        done = self.post(f"/api/v1/security/access-reviews/{review['id']}/complete/").json()
        self.assertEqual(done["status"], "completed")
        agent.refresh_from_db()
        self.seller.refresh_from_db()
        self.assertEqual((agent.paused, self.seller.is_active, Integration.objects.get(name="Vercel").enabled), (True, False, False))
        self.assertEqual(self.client.patch(f"/api/v1/security/access-review-items/{review['items'][0]['id']}/", {"decision": "keep"}, content_type=JSON).status_code, 409)

    def test_a_rotation_is_a_task_for_the_credential_owner_and_resets_the_clock(self):
        credential = Credential.objects.create(name="Brevo SMTP key", location="env:EMAIL_HOST_PASSWORD", owner=self.owner, rotated_at=date(2026, 1, 1))
        raise_alert(f"credential:{credential.pk}", Alert.Kind.CREDENTIAL, "Rotate Brevo")
        started = self.post("/api/v1/security/rotations/", {"credential": credential.pk}).json()
        self.assertEqual(Task.objects.get(pk=started["task"]).assignee, self.owner)
        self.assertEqual(self.post("/api/v1/security/rotations/", {"credential": credential.pk}).status_code, 409)
        done = self.post(f"/api/v1/security/rotations/{started['id']}/complete/", {"note": "New key in the VPS env"}).json()
        credential.refresh_from_db()
        self.assertEqual((done["status"], credential.rotated_at, Task.objects.get(pk=started["task"]).status), ("done", timezone.localdate(), "done"))
        self.assertFalse(Alert.objects.filter(key=f"credential:{credential.pk}", resolved_at=None).exists())
        self.assertEqual(SecretRotation.objects.count(), 1)


class ComplianceAndIncidentTests(PlatformBase):
    def test_privacy_register_and_legal_notice_reviews(self):
        record = self.post("/api/v1/security/personal-data/", {"product": self.product.pk, "name": "Customer contacts", "data_subjects": "Customers' staff", "data_fields": "Name, email, phone", "purpose": "Support and billing", "legal_basis": "contract", "retention_days": 1825})
        self.assertEqual(record.status_code, 201)
        notice = self.post("/api/v1/security/legal-notices/", {"product": self.product.pk, "kind": "privacy", "title": "Privacy policy", "published_on": "2025-01-10", "review_every_days": 365}).json()
        self.assertEqual(notice["review_due"], "2026-01-10")
        services.check_legal_notices(date(2026, 1, 11))
        self.assertTrue(Alert.objects.filter(key=f"legal-notice:{notice['id']}", resolved_at=None).exists())
        LegalNotice.objects.filter(pk=notice["id"]).update(reviewed_on=date(2026, 1, 11))
        services.check_legal_notices(date(2026, 1, 12))
        self.assertFalse(Alert.objects.filter(key=f"legal-notice:{notice['id']}", resolved_at=None).exists())

    def test_an_incident_keeps_its_timeline_and_postmortem(self):
        incident = self.post("/api/v1/platform/incidents/", {"title": "Checkout down", "severity": "sev1", "product": self.product.pk}).json()
        changed = self.client.patch(f"/api/v1/platform/incidents/{incident['id']}/", {"status": "mitigated", "responsible": self.owner.pk}, content_type=JSON).json()
        self.assertIsNotNone(changed["mitigated_at"])
        self.assertEqual(self.post(f"/api/v1/platform/incidents/{incident['id']}/timeline/", {"kind": "action", "text": "Rolled back to v1.3.9"}).status_code, 200)
        self.assertEqual(self.post(f"/api/v1/platform/incidents/{incident['id']}/timeline/", {"kind": "status", "text": "x"}).status_code, 400)
        self.client.patch(f"/api/v1/platform/incidents/{incident['id']}/", {"status": "resolved", "root_cause": "Expired certificate", "follow_up": "Alert 21 days before"}, content_type=JSON)
        timeline = self.client.get(f"/api/v1/platform/incidents/{incident['id']}/timeline/").json()
        self.assertEqual([event["kind"] for event in timeline], ["status", "status", "action", "status"])
        self.assertEqual(timeline[1]["text"], "Status: Mitigated. Responsible: Alex Rivera.")
        self.assertEqual(IncidentEvent.objects.count(), 4)
