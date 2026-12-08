import json

from django.core.management.base import BaseCommand

from knowledgebase import evaluation
from knowledgebase.models import EvalRun


class Command(BaseCommand):
    help = "Run the knowledge reference set. Retrieval only by default (free); --full also asks the agent (Claude API cost)."

    def add_arguments(self, parser):
        parser.add_argument("--full", action="store_true")

    def handle(self, *args, full=False, **options):
        run = evaluation.run(EvalRun.Mode.FULL if full else EvalRun.Mode.RETRIEVAL)
        self.stdout.write(json.dumps({"run": run.pk, "mode": run.mode, **run.metrics}, indent=2))
