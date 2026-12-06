from datetime import datetime, timedelta, timezone as dt_timezone
from unittest import mock
from uuid import uuid4

from django.contrib.auth.models import User
from django.core import mail
from django.test import TestCase, override_settings
from django.utils import timezone

from commercial import outreach
from commercial.models import LeadEmail, LeadOutreach
from orchestration.tests.test_orchestration import FakeClaude, worker
from os_ui.models import Lead, Product
from work.models import AgentMessage

# A Tuesday at 15:00 UTC, 10:00 in Colombia.
WORKING_HOUR = datetime(2026, 12, 8, 15, 0, tzinfo=dt_timezone.utc)


def first_touch(fit=True, body="Hola Ana, vi que llevan los registros de 3 fincas en Excel."):
    return outreach.FirstTouch(
        score=82 if fit else 15,
        fit=fit,
        summary="Ganadería mediana, tres sedes, registros en Excel.",
        recommended_plan="Pro",
        language="es",
        subject="Registros de sus 3 fincas",
        body=body if fit else "",
        office_note="Llegó un lead de ganadería con buen encaje.",
    )


@override_settings(
    ANTHROPIC_API_KEY="test-key",
    SALES_FROM_EMAIL="Laura <ventas@luminaw.co>",
    SALES_REPLY_TO="ventas@luminaw.co",
    SALES_SIGNATURE="Laura\\nLúmina W",
    OS_PUBLIC_URL="https://os.example.test",
)
class LeadOutreachTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username="owner", is_superuser=True)
        self.sales = worker(self.owner, "Sales", "commercial", autonomy_level=2)
        self.product = Product.objects.create(name="TerraCore", description="Farm records")
        self.lead = Lead.objects.create(
            submission_id=uuid4(), name="Ana", email="ana@example.test", company="Finca Ana", site_count=3,
            records_system="Excel", product=self.product, form_type="demo", source="/", locale="es",
            consent_at=timezone.now(), consent_version="v1",
        )

    def test_first_touch_qualifies_sends_and_notes_in_the_office(self):
        fake = FakeClaude(first_touch())
        result = outreach.first_touch(self.lead.pk, client=fake)
        self.assertEqual((result.score, result.fit, result.emails_sent), (82, True, 1))
        self.assertIsNotNone(result.next_email_at)
        self.assertEqual(len(mail.outbox), 1)
        sent = mail.outbox[0]
        self.assertEqual((sent.to, sent.from_email, sent.reply_to), (["ana@example.test"], "Laura <ventas@luminaw.co>", ["ventas@luminaw.co"]))
        self.assertIn("Laura\nLúmina W", sent.body)
        self.assertIn("https://os.example.test/api/public/v1/leads/unsubscribe/?t=", sent.body)
        self.assertIn("List-Unsubscribe", sent.extra_headers)
        self.assertEqual(LeadEmail.objects.get().status, LeadEmail.Status.SENT)
        self.assertIn("Finca Ana", fake.calls[0]["messages"][0]["content"] if isinstance(fake.calls[0]["messages"][0]["content"], str) else str(fake.calls[0]["messages"]))
        self.assertTrue(AgentMessage.objects.filter(agent=self.sales, text__contains=f"lead #{self.lead.pk}").exists())
        from api.serializers import LeadSerializer

        shown = LeadSerializer(Lead.objects.get(pk=self.lead.pk)).data["outreach"]
        self.assertEqual((shown["score"], shown["emails"][0]["status"]), (82, "sent"))

    def test_assistance_level_keeps_the_email_as_a_draft(self):
        self.sales.autonomy_level = 1
        self.sales.save()
        outreach.first_touch(self.lead.pk, client=FakeClaude(first_touch()))
        self.assertEqual(mail.outbox, [])
        self.assertEqual(LeadEmail.objects.get().status, LeadEmail.Status.DRAFT)
        self.assertIsNone(LeadOutreach.objects.get().next_email_at)

    def test_approval_rule_or_missing_sender_keeps_drafts(self):
        self.sales.approval_rules = [outreach.ACTION]
        self.sales.save()
        self.assertFalse(outreach.may_send(self.sales))
        self.sales.approval_rules = []
        with override_settings(SALES_FROM_EMAIL=""):
            self.assertFalse(outreach.may_send(self.sales))
        self.assertTrue(outreach.may_send(self.sales))

    def test_a_lead_that_does_not_fit_gets_no_email(self):
        result = outreach.first_touch(self.lead.pk, client=FakeClaude(first_touch(fit=False)))
        self.assertEqual(result.stop_reason, "not_a_fit")
        self.assertEqual(mail.outbox, [])
        self.assertFalse(LeadEmail.objects.exists())

    def test_first_touch_runs_once_per_lead(self):
        outreach.first_touch(self.lead.pk, client=FakeClaude(first_touch()))
        self.assertIsNone(outreach.first_touch(self.lead.pk, client=FakeClaude(first_touch())))
        self.assertEqual(len(mail.outbox), 1)

    def test_follow_ups_go_out_when_due_and_the_sequence_ends(self):
        outreach.first_touch(self.lead.pk, client=FakeClaude(first_touch()))
        state = LeadOutreach.objects.get()
        state.next_email_at = WORKING_HOUR - timedelta(minutes=1)
        state.save()
        fake = FakeClaude(outreach.FollowUp(subject="Re: Registros", body="Un dato más sobre los partos."))
        self.assertEqual(outreach.follow_ups(now=WORKING_HOUR, client=fake), 1)
        state.refresh_from_db()
        self.assertEqual(state.emails_sent, 2)
        self.assertIn("Emails already sent", fake.calls[0]["messages"][0]["content"] if isinstance(fake.calls[0]["messages"][0]["content"], str) else str(fake.calls[0]["messages"]))
        state.next_email_at = WORKING_HOUR - timedelta(minutes=1)
        state.save()
        outreach.follow_ups(now=WORKING_HOUR, client=FakeClaude(outreach.FollowUp(subject="Cierro", body="Quedo atento.")))
        state.refresh_from_db()
        self.assertEqual((state.emails_sent, state.stop_reason, state.next_email_at), (3, "sequence_finished", None))
        self.assertEqual(outreach.follow_ups(now=WORKING_HOUR, client=FakeClaude()), 0)
        self.assertEqual(len(mail.outbox), 3)

    def test_follow_ups_wait_for_working_hours_and_skip_closed_leads(self):
        outreach.first_touch(self.lead.pk, client=FakeClaude(first_touch()))
        LeadOutreach.objects.update(next_email_at=WORKING_HOUR - timedelta(days=1))
        saturday = WORKING_HOUR + timedelta(days=4)
        night = WORKING_HOUR.replace(hour=3)
        self.assertEqual(outreach.follow_ups(now=saturday, client=FakeClaude()), 0)
        self.assertEqual(outreach.follow_ups(now=night, client=FakeClaude()), 0)
        Lead.objects.filter(pk=self.lead.pk).update(stage=Lead.Stage.DISQUALIFIED)
        self.assertEqual(outreach.follow_ups(now=WORKING_HOUR, client=FakeClaude()), 0)
        self.assertEqual(LeadOutreach.objects.get().stop_reason, "lead_disqualified")

    def test_unsubscribe_asks_on_get_and_stops_on_post(self):
        outreach.first_touch(self.lead.pk, client=FakeClaude(first_touch()))
        url = outreach.unsubscribe_url(self.lead).replace("https://os.example.test", "")
        self.assertContains(self.client.get(url), "<form")
        self.assertIsNone(LeadOutreach.objects.get().stopped_at)
        self.assertEqual(self.client.post(url).status_code, 200)
        self.assertEqual(LeadOutreach.objects.get().stop_reason, "unsubscribed")
        self.assertEqual(self.client.post("/api/public/v1/leads/unsubscribe/?t=forged").status_code, 404)

    def test_a_new_public_lead_queues_the_first_touch(self):
        from public_api import views

        with mock.patch("commercial.tasks.lead_first_touch.defer") as defer:
            views._queue_lead_outreach(self.lead.pk)
        defer.assert_called_once_with(lead_id=self.lead.pk)
        self.sales.delete()
        with mock.patch("commercial.tasks.lead_first_touch.defer") as defer:
            views._queue_lead_outreach(self.lead.pk)
        defer.assert_not_called()
