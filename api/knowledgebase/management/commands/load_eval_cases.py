import csv

from django.core.management.base import BaseCommand, CommandError

from knowledgebase import evaluation


class Command(BaseCommand):
    help = "Load reference cases from the CSV export of the template's Preguntas sheet. All rows or none."

    def add_arguments(self, parser):
        parser.add_argument("path")

    def handle(self, *args, path, **options):
        with open(path, newline="", encoding="utf-8-sig") as handle:
            sample = handle.read(4096)
            handle.seek(0)
            dialect = csv.Sniffer().sniff(sample, delimiters=",;\t")
            try:
                created = evaluation.load_cases(csv.DictReader(handle, dialect=dialect))
            except evaluation.CaseError as exc:
                raise CommandError(f"Nothing loaded.\n{exc}") from exc
        self.stdout.write(f"Loaded {len(created)} cases.")
