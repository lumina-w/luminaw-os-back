from api.tests import APITestCaseBase
from governance.models import ChangeRecord
from os_ui.models import Product, PublishState
from work import engine
from work.models import Event, Objective, Schedule, Task, Trigger

JSON = "application/json"


class TaskAPITests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.other_product = Product.objects.create(name="OKroot", description="x", state=PublishState.ACTIVE)
        self.dev = self._make_user("dev-tasks", "os-development", products=[self.product])
        self.owner = self._make_user("owner-tasks", "os-owner")

    def login(self, user):
        from django_otp.plugins.otp_totp.models import TOTPDevice

        self.client.force_login(user)
        session = self.client.session
        session["otp_device_id"] = TOTPDevice.objects.get(user=user).persistent_id
        session.save()

    def create_task(self, **overrides):
        payload = {"title": "Write the release notes", "department": "engineering", "product": self.product.pk, "assignee": self.dev.pk, "priority": "high"}
        payload.update(overrides)
        return self.client.post("/api/v1/tasks/", payload, content_type=JSON)

    def test_person_completes_an_assigned_task_with_evidence_and_history(self):
        created = self.create_task()
        self.assertEqual(created.status_code, 201, created.content)
        task_id = created.json()["id"]

        self.login(self.dev)
        mine = self.client.get("/api/v1/tasks/?mine=1").json()
        self.assertEqual([item["id"] for item in mine], [task_id])
        self.assertTrue(mine[0]["can"]["complete"])
        self.assertFalse(mine[0]["can"]["edit"])

        self.assertEqual(self.client.post(f"/api/v1/tasks/{task_id}/start/").json()["status"], "in_progress")
        evidence = [{"label": "PR", "url": "https://github.com/lumina-w/x/pull/1"}]
        done = self.client.post(f"/api/v1/tasks/{task_id}/complete/", {"evidence": evidence, "note": "Merged"}, content_type=JSON)
        self.assertEqual(done.status_code, 200, done.content)
        body = done.json()
        self.assertEqual((body["status"], body["evidence"], body["completed_by_name"]), ("done", evidence, "Alex Rivera"))
        self.assertEqual([entry["changes"]["status"]["after"] for entry in body["history"] if "status" in entry["changes"]][:2], ["done", "in_progress"])
        self.assertTrue(Event.objects.filter(name="task.completed", object_id=task_id).exists())
        self.assertEqual(self.client.post(f"/api/v1/tasks/{task_id}/complete/", {}, content_type=JSON).status_code, 409)

    def test_collaborator_cannot_create_edit_or_see_other_tasks(self):
        foreign = self.create_task(assignee=self.owner.pk).json()["id"]
        self.login(self.dev)
        self.assertEqual(self.create_task().status_code, 403)
        self.assertEqual(self.client.get("/api/v1/tasks/").json(), [])
        self.assertEqual(self.client.get(f"/api/v1/tasks/{foreign}/").status_code, 404)
        self.assertEqual(self.client.post(f"/api/v1/tasks/{foreign}/complete/", {}, content_type=JSON).status_code, 404)

    def test_owner_moves_any_task_and_assignee_must_be_active(self):
        task_id = self.create_task().json()["id"]
        self.assertEqual(self.client.post(f"/api/v1/tasks/{task_id}/block/").json()["status"], "blocked")
        self.assertEqual(self.client.post(f"/api/v1/tasks/{task_id}/cancel/").json()["status"], "cancelled")
        self.dev.is_active = False
        self.dev.save(update_fields=["is_active"])
        self.assertEqual(self.create_task().status_code, 400)

    def test_dependencies_block_completion_and_cycles_are_rejected(self):
        first = self.create_task(title="First").json()["id"]
        second = self.create_task(title="Second", depends_on=[first]).json()["id"]
        self.assertEqual(self.client.post(f"/api/v1/tasks/{second}/start/").status_code, 409)
        cycle = self.client.patch(f"/api/v1/tasks/{first}/", {"depends_on": [second]}, content_type=JSON)
        self.assertEqual(cycle.status_code, 400)
        self.assertIn("depends_on", cycle.json())

    def test_automated_task_validates_its_action_and_cannot_be_moved_by_hand(self):
        bad = self.create_task(action="integrations.refresh_product", params={})
        self.assertEqual(bad.status_code, 400)
        created = self.create_task(action="integrations.refresh_product", params={"product": self.product.pk}, assignee=None)
        self.assertEqual(created.status_code, 201, created.content)
        self.assertEqual(created.json()["status"], "queued")
        task_id = created.json()["id"]
        self.assertEqual(self.client.post(f"/api/v1/tasks/{task_id}/complete/", {}, content_type=JSON).status_code, 409)
        self.assertEqual(self.client.patch(f"/api/v1/tasks/{task_id}/", {"action": "work.check_overdue"}, content_type=JSON).status_code, 400)

    def test_failed_automated_task_is_retried_by_the_owner(self):
        task = engine.spawn(title="Refresh", action="work.check_overdue", max_attempts=1)
        Task.objects.filter(pk=task.pk).update(status=Task.Status.FAILED, attempts=1)
        response = self.client.post(f"/api/v1/tasks/{task.pk}/retry/")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["status"], "queued")
        self.login(self.dev)
        self.assertEqual(self.client.post(f"/api/v1/tasks/{task.pk}/retry/").status_code, 403)

    def test_read_only_reads_the_tasks_of_their_products(self):
        mine = self.create_task().json()["id"]
        self.create_task(product=self.other_product.pk, assignee=self.owner.pk)
        unassigned = self.create_task(product=None, assignee=None).json()["id"]
        viewer = self._make_user("viewer-tasks", "os-read-only", products=[self.product])
        ids = {item["id"] for item in self.client.get("/api/v1/tasks/").json()}
        self.assertEqual(ids, {mine, unassigned})
        self.assertEqual(self.client.post(f"/api/v1/tasks/{mine}/complete/", {}, content_type=JSON).status_code, 403)
        self.assertTrue(viewer.is_active)

    def test_writes_are_in_the_change_log(self):
        task_id = self.create_task().json()["id"]
        self.client.patch(f"/api/v1/tasks/{task_id}/", {"priority": "low"}, content_type=JSON)
        actions = list(ChangeRecord.objects.filter(object_type="tasks", object_id=task_id).values_list("action", flat=True))
        self.assertEqual(sorted(actions), ["create", "update"])


class ObjectiveAPITests(APITestCaseBase):
    def test_owner_creates_objective_and_sees_progress(self):
        owner = self._make_user("owner-obj", "os-owner")
        created = self.client.post("/api/v1/objectives/", {"title": "Launch OKroot billing", "product": self.product.pk}, content_type=JSON)
        self.assertEqual(created.status_code, 201, created.content)
        objective = Objective.objects.get(pk=created.json()["id"])
        self.assertEqual(objective.created_by, owner)
        done = engine.spawn(title="One", objective=objective)
        engine.complete(done, owner)
        engine.spawn(title="Two", objective=objective)
        body = self.client.get(f"/api/v1/objectives/{objective.pk}/").json()
        self.assertEqual((body["task_total"], body["task_done"]), (2, 1))
        tasks = self.client.get(f"/api/v1/tasks/?objective={objective.pk}").json()
        self.assertEqual(len(tasks), 2)

    def test_read_only_reads_and_collaborators_are_refused(self):
        Objective.objects.create(title="x", created_by=self._make_user("owner-obj2", "os-owner"))
        self._make_user("viewer-obj", "os-read-only")
        self.assertEqual(len(self.client.get("/api/v1/objectives/").json()), 1)
        self.assertEqual(self.client.post("/api/v1/objectives/", {"title": "y"}, content_type=JSON).status_code, 403)
        self._make_user("dev-obj", "os-development")
        self.assertEqual(self.client.get("/api/v1/objectives/").status_code, 403)


class AutomationAPITests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.owner = self._make_user("owner-auto", "os-owner")

    def test_schedule_crud_validation_and_run_now(self):
        bad = self.client.post("/api/v1/schedules/", {"name": "Bad", "cron": "hourly", "task_title": "x"}, content_type=JSON)
        self.assertEqual(bad.status_code, 400)
        self.assertIn("cron", bad.json())
        created = self.client.post(
            "/api/v1/schedules/",
            {"name": "Refresh TerraCore", "cron": "0 * * * *", "task_title": "Refresh", "action": "integrations.refresh_product", "params": {"product": self.product.pk}},
            content_type=JSON,
        )
        self.assertEqual(created.status_code, 201, created.content)
        schedule_id = created.json()["id"]
        self.assertIsNotNone(created.json()["next_run_at"])

        paused = self.client.patch(f"/api/v1/schedules/{schedule_id}/", {"enabled": False}, content_type=JSON).json()
        self.assertIsNone(paused["next_run_at"])
        resumed = self.client.patch(f"/api/v1/schedules/{schedule_id}/", {"enabled": True}, content_type=JSON).json()
        self.assertIsNotNone(resumed["next_run_at"])

        run = self.client.post(f"/api/v1/schedules/{schedule_id}/run/")
        self.assertEqual(run.status_code, 201)
        self.assertEqual((run.json()["schedule"], run.json()["status"]), (schedule_id, "queued"))
        self.assertTrue(ChangeRecord.objects.filter(object_type="schedules", object_id=schedule_id, action="update").exists())

    def test_trigger_validation_and_event_and_run_logs(self):
        bad = self.client.post("/api/v1/triggers/", {"name": "x", "event_name": "made.up", "task_title": "x"}, content_type=JSON)
        self.assertEqual(bad.status_code, 400)
        created = self.client.post(
            "/api/v1/triggers/",
            {"name": "Sync failures", "event_name": "integrations.sync_failed", "task_title": "Investigate the failed sync", "assignee": self.owner.pk},
            content_type=JSON,
        )
        self.assertEqual(created.status_code, 201, created.content)
        self.assertEqual(Trigger.objects.get().event_name, "integrations.sync_failed")
        Event.objects.create(name="integrations.sync_failed", source="integrations")
        events = self.client.get("/api/v1/events/?name=integrations.sync_failed").json()
        self.assertEqual(len(events), 1)
        self.assertEqual(self.client.get("/api/v1/runs/?status=failed").json(), [])

    def test_catalog_lists_events_actions_and_assignees(self):
        catalog = self.client.get("/api/v1/work/catalog/").json()
        self.assertIn("integrations.sync_failed", [item["name"] for item in catalog["events"]])
        refresh = next(item for item in catalog["actions"] if item["name"] == "integrations.refresh_product")
        self.assertEqual(refresh["params"][0]["kind"], "product")
        self.assertIn(self.owner.pk, [item["id"] for item in catalog["assignees"]])

    def test_automations_are_owner_only(self):
        Schedule.objects.create(name="s", cron="* * * * *", task_title="x", created_by=self.owner)
        self._make_user("dev-auto", "os-development")
        for url in ("/api/v1/schedules/", "/api/v1/triggers/", "/api/v1/events/", "/api/v1/runs/"):
            self.assertEqual(self.client.get(url).status_code, 403, url)
        self.assertEqual(self.client.get("/api/v1/work/catalog/").json()["assignees"], [])

    def test_approval_request_publishes_an_event(self):
        self._make_user("dev-request", "os-development", can_request=True)
        response = self.client.post("/api/v1/tools/", {"name": "Sentry", "url": "https://sentry.io", "purpose": "Errors"}, content_type=JSON)
        self.assertEqual(response.status_code, 202, response.content)
        self.assertTrue(Event.objects.filter(name="approval.requested", source="governance").exists())
