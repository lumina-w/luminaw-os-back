"""Phase 0 of the RAG roadmap (docs/rag-roadmap.md): run the reference set against the knowledge agent and measure
it, so every later phase is judged against a baseline instead of an impression."""

import re
from collections import defaultdict
from decimal import Decimal

from django.utils import timezone

from orchestration import claude

from . import actions, services, text
from .models import Chunk, EvalCase, EvalResult, EvalRun

CITATION_MARK = re.compile(r"\[\d+\]")
NUMBER = re.compile(r"\d+(?:[.,]\d+)*")


def _numbers(value):
    return {match.replace(",", "").replace(".", "") for match in NUMBER.findall(CITATION_MARK.sub(" ", value))}


def unsupported_numbers(answer, passages):
    """Figures in the answer that appear in none of the passages it cites. Separators are ignored, so 1.200 and 1,200
    match; a figure the agent computed (a sum, a percentage) shows up here too, which is the point."""
    supported = set().union(*(_numbers(passage) for passage in passages)) if passages else set()
    return sorted(_numbers(answer) - supported)


def has_facts(answer, facts):
    folded = text.fold(answer)
    return all(text.fold(fact) in folded for fact in facts)


def _score_answer(case, result, passages):
    cited = set(result.cited_refs)
    expected = set(case.expected_refs)
    if cited and expected:
        result.citation_precision = round(len(cited & expected) / len(cited), 4)
    if result.answered:
        result.unsupported_numbers = unsupported_numbers(result.answer, passages)
    if case.kind == EvalCase.Kind.UNANSWERABLE:
        result.correct = not result.answered
        result.invented = bool(result.answered)
        return
    if not result.answered:
        result.correct = False
    elif case.expected_facts:
        result.correct = has_facts(result.answer, case.expected_facts)
    elif expected:
        result.correct = bool(cited & expected)
    else:
        result.correct = True


def _evaluate(case, run, client):
    hits = services.search(case.question, limit=actions.PASSAGES)
    retrieved = list(dict.fromkeys(chunk.entry.ref for chunk, _ in hits))
    result = EvalResult(
        run=run, case=case, question=case.question, kind=case.kind, department=case.department, retrieved_refs=retrieved,
        retrieval_hit=bool(set(retrieved) & set(case.expected_refs)) if case.expected_refs else None,
    )
    if run.mode == EvalRun.Mode.FULL:
        try:
            question = actions.ask(case.question, client=client)
        except claude.AgentRunError as exc:
            result.error = str(exc)[:500]
            result.correct = False
        else:
            chunks = Chunk.objects.select_related("entry").filter(pk__in=[citation["chunk"] for citation in question.citations])
            result.answer, result.answered = question.answer, question.answered
            result.cited_refs = sorted({chunk.entry.ref for chunk in chunks})
            _score_answer(case, result, [chunk.text for chunk in chunks])
            result.cost_usd = question.run.cost_usd if question.run_id else Decimal(0)
            question.delete()  # an evaluation is not a question someone asked
    result.save()
    return result


def _rate(part, whole):
    return round(part / whole, 4) if whole else None


def summarize(results):
    """The figures each phase must improve: retrieval recall, accuracy, right refusals and invented answers."""
    with_refs = [result for result in results if result.retrieval_hit is not None]
    scored = [result for result in results if result.correct is not None]
    traps = [result for result in scored if result.kind == EvalCase.Kind.UNANSWERABLE]
    precisions = [result.citation_precision for result in scored if result.citation_precision is not None]
    by_department = defaultdict(list)
    for result in scored:
        by_department[result.department].append(result.correct)
    return {
        "cases": len(results),
        "retrieval_recall": _rate(sum(result.retrieval_hit for result in with_refs), len(with_refs)),
        "accuracy": _rate(sum(result.correct for result in scored), len(scored)),
        "right_refusals": _rate(sum(result.correct for result in traps), len(traps)),
        "invented": sum(bool(result.invented) for result in scored),
        "answers_with_unsupported_numbers": sum(bool(result.unsupported_numbers) for result in scored),
        "citation_precision": round(sum(precisions) / len(precisions), 4) if precisions else None,
        "errors": sum(bool(result.error) for result in results),
        "accuracy_by_department": {department: _rate(sum(values), len(values)) for department, values in sorted(by_department.items())},
        "cost_usd": str(sum((result.cost_usd for result in scored), Decimal(0))),
    }


def run(mode=EvalRun.Mode.RETRIEVAL, user=None, client=None):
    evaluation = EvalRun.objects.create(mode=mode, started_by=user)
    results = [_evaluate(case, evaluation, client) for case in EvalCase.objects.filter(active=True)]
    evaluation.cases = len(results)
    evaluation.metrics = summarize(results)
    evaluation.finished_at = timezone.now()
    evaluation.save(update_fields=["cases", "metrics", "finished_at"])
    return evaluation
