from io import StringIO
from unittest import mock

from django.core.management import CommandError, call_command
from django.test import override_settings

from knowledgebase import actions, evaluation
from knowledgebase.models import EvalCase, EvalResult, EvalRun, Question
from orchestration import claude
from orchestration.tests.test_orchestration import FakeClaude, worker
from work.models import Task

from knowledgebase.tests.test_knowledgebase import KnowledgeBase

DEPLOY = "github:lumina-w/okroot-back/docs/deploy.md"


class EvaluationBase(KnowledgeBase):
    def setUp(self):
        super().setUp()
        self.deploy = EvalCase.objects.create(question="How do production deploys work?", kind="document", department="engineering", expected_refs=[DEPLOY], expected_facts=["backup"])
        self.refund = EvalCase.objects.create(question="How do I refund a customer?", kind="document", department="finance", expected_refs=["process:999"])
        self.trap = EvalCase.objects.create(question="Who approves vacations at the Mars office?", kind="unanswerable", department="operations")
        EvalCase.objects.create(question="Retired", kind="unanswerable", department="operations", active=False)


class ScoringTests(EvaluationBase):
    def test_figures_must_appear_in_a_cited_passage(self):
        self.assertEqual(evaluation.unsupported_numbers("It costs 1.200 COP and takes 3 days [1].", ["Price: 1,200 COP."]), ["3"])
        self.assertEqual(evaluation.unsupported_numbers("Two weeks ahead [2].", []), [])

    def test_facts_match_without_case_or_accents(self):
        self.assertTrue(evaluation.has_facts("Pide las VACACIONES con anticipacion", ["vacaciones", "anticipación"]))
        self.assertFalse(evaluation.has_facts("Request them early", ["two weeks"]))


class RetrievalRunTests(EvaluationBase):
    def test_a_retrieval_run_measures_recall_without_calling_the_agent(self):
        with mock.patch.object(claude.anthropic, "Anthropic") as anthropic:
            run = evaluation.run()
        anthropic.assert_not_called()
        self.assertEqual((run.mode, run.cases), ("retrieval", 3))
        self.assertEqual(run.metrics["retrieval_recall"], 0.5)  # deploy found, the refund case points at a missing entry
        self.assertIsNone(run.metrics["accuracy"])
        hit = run.results.get(case=self.deploy)
        self.assertTrue(hit.retrieval_hit)
        self.assertIn(DEPLOY, hit.retrieved_refs)
        self.assertIsNone(run.results.get(case=self.trap).retrieval_hit)

    def test_the_command_prints_the_metrics(self):
        out = StringIO()
        call_command("evaluate_knowledge", stdout=out)
        self.assertIn('"retrieval_recall": 0.5', out.getvalue())


@override_settings(ANTHROPIC_API_KEY="test-key")
class FullRunTests(EvaluationBase):
    def setUp(self):
        super().setUp()
        worker(self.owner, "Librarian", "knowledge")

    def run_full(self, *answers):
        fake = FakeClaude(*answers)
        return evaluation.run(EvalRun.Mode.FULL, client=fake)

    def test_right_answers_right_refusals_and_invented_answers_are_counted(self):
        run = self.run_full(
            actions.Answer(answer="They need the owner's approval and a backup first, within 24 hours [1].", citations=[1], answered=True),
            actions.Answer(answer="Check the invoice, then refund it [1].", citations=[1], answered=True),
            actions.Answer(answer="The Mars director approves them [1].", citations=[1], answered=True),
        )
        deploy, refund, trap = (run.results.get(case=case) for case in (self.deploy, self.refund, self.trap))
        self.assertEqual((deploy.correct, deploy.cited_refs, deploy.citation_precision), (True, [DEPLOY], 1.0))
        self.assertEqual(deploy.unsupported_numbers, ["24"])
        self.assertFalse(refund.correct)  # it cited a source that is not the expected one
        self.assertEqual((trap.correct, trap.invented), (False, True))
        self.assertEqual(run.metrics["invented"], 1)
        self.assertEqual(run.metrics["right_refusals"], 0.0)
        self.assertEqual(run.metrics["answers_with_unsupported_numbers"], 1)
        self.assertAlmostEqual(run.metrics["accuracy"], 0.3333, places=4)
        self.assertEqual(run.metrics["accuracy_by_department"]["engineering"], 1.0)
        self.assertFalse(Question.objects.exists())  # evaluations stay out of the question log

    def test_a_refusal_is_right_only_for_a_question_the_sources_do_not_hold(self):
        refused = actions.Answer(answer="The internal sources do not cover it.", citations=[], answered=False)
        run = self.run_full(refused, refused, refused)
        self.assertEqual(run.metrics["right_refusals"], 1.0)
        self.assertEqual(run.metrics["invented"], 0)
        self.assertFalse(run.results.get(case=self.deploy).correct)

    def test_an_agent_error_is_recorded_as_a_wrong_result(self):
        run = self.run_full(actions.Answer(answer="Trust me [9].", citations=[9], answered=True))
        result = run.results.get(case=self.deploy)
        self.assertEqual((result.correct, bool(result.error)), (False, True))
        self.assertGreaterEqual(run.metrics["errors"], 1)


class EvaluationApiTests(EvaluationBase):
    def test_the_owner_writes_cases_that_point_at_real_entries(self):
        created = self.post("/api/v1/knowledge/eval-cases/", {"question": "Vacations?", "kind": "document", "department": "operations", "expected_refs": ["handbook:vacations"], "expected_facts": ["two weeks"]})
        self.assertEqual(created.status_code, 201)
        self.assertEqual(self.post("/api/v1/knowledge/eval-cases/", {"question": "x", "kind": "document", "department": "operations", "expected_refs": ["handbook:nope"]}).status_code, 400)
        self.assertEqual(self.post("/api/v1/knowledge/eval-cases/", {"question": "x", "kind": "document", "department": "operations"}).status_code, 400)
        self.assertEqual(self.post("/api/v1/knowledge/eval-cases/", {"question": "x", "kind": "unanswerable", "department": "operations", "expected_facts": ["y"]}).status_code, 400)

    def test_only_the_owner_sees_the_reference_set(self):
        dev = self._make_user("dev", "os-development", products=[self.product], sections=["technical"])
        self.login(dev)
        self.assertEqual(self.client.get("/api/v1/knowledge/eval-cases/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/knowledge/eval-runs/").status_code, 403)

    def test_a_retrieval_run_answers_at_once_and_a_full_run_is_queued_once(self):
        response = self.post("/api/v1/knowledge/eval-runs/", {"mode": "retrieval"})
        self.assertEqual((response.status_code, response.json()["cases"]), (201, 3))
        self.assertEqual(len(self.client.get(f"/api/v1/knowledge/eval-runs/{response.json()['id']}/").json()["results"]), 3)
        queued = self.post("/api/v1/knowledge/eval-runs/", {"mode": "full"})
        self.assertEqual(queued.status_code, 202)
        task = Task.objects.get(pk=queued.json()["task"])
        self.assertEqual((task.action, task.params, task.max_attempts), ("knowledgebase.evaluate", {"mode": "full"}, 1))
        self.assertEqual(EvalResult.objects.filter(run__mode="full").count(), 0)


class TemplateLoadTests(EvaluationBase):
    def write(self, body):
        import tempfile

        handle = tempfile.NamedTemporaryFile("w", suffix=".csv", delete=False, encoding="utf-8")
        handle.write(body)
        handle.close()
        return handle.name

    def test_the_template_loads_by_title_or_ref_and_skips_examples(self):
        path = self.write(
            "question,kind,department,product,sources,facts,notes\n"
            "EJEMPLO: borrar,document,operations,,Vacations,x,\n"
            "¿Con cuánta anticipación pido vacaciones?,document,operations,,vacations,dos semanas,\n"
            f"How do deploys work?,document,engineering,{self.product.name},{DEPLOY},backup; approval,\n"
            "¿Hay política de vehículos?,unanswerable,operations,,,,trap\n"
        )
        out = StringIO()
        call_command("load_eval_cases", path, stdout=out)
        self.assertIn("Loaded 3 cases", out.getvalue())
        loaded = EvalCase.objects.get(question__startswith="¿Con cuánta")
        self.assertEqual((loaded.expected_refs, loaded.expected_facts), (["handbook:vacations"], ["dos semanas"]))
        self.assertEqual(EvalCase.objects.get(question="How do deploys work?").product, self.product)

    def test_one_bad_row_loads_nothing_and_names_every_error(self):
        path = self.write(
            "question;kind;department;product;sources;facts;notes\n"
            "Good one;document;operations;;Vacations;;\n"
            "Bad kind;guess;operations;;;;\n"
            "Bad source;document;finance;;Nowhere;;\n"
        )
        before = EvalCase.objects.count()
        with self.assertRaisesMessage(CommandError, "row 3: kind must be"):
            call_command("load_eval_cases", path)
        with self.assertRaisesMessage(CommandError, "row 4: No single entry is called 'Nowhere'"):
            call_command("load_eval_cases", path)
        self.assertEqual(EvalCase.objects.count(), before)
