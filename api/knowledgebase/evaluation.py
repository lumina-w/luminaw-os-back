"""Phase 0 of the RAG roadmap (api/docs/rag-roadmap.md): run the reference set against the knowledge agent and measure
it, so every later phase is judged against a baseline instead of an impression."""

import re
from collections import defaultdict
from decimal import Decimal

from django.db.models import Q
from django.utils import timezone

from orchestration import claude
from work.models import Department

from knowledgebase import actions, services, text
from knowledgebase.models import Chunk, Entry, EvalCase, EvalResult, EvalRun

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


class CaseError(ValueError):
    pass


def check_case(kind, refs, facts):
    """The rules every reference case keeps, from the API or from a file."""
    if kind == EvalCase.Kind.UNANSWERABLE and (refs or facts):
        raise CaseError("A question that is not in the sources has no expected entries or facts.")
    if kind == EvalCase.Kind.DOCUMENT and not refs:
        raise CaseError("A document question names the entries that hold its answer.")
    unknown = sorted(set(refs) - set(Entry.objects.filter(ref__in=refs).values_list("ref", flat=True)))
    if unknown:
        raise CaseError(f"Unknown entries: {', '.join(unknown)}.")


def _split(value):
    return [part.strip() for part in (value or "").split(";") if part.strip()]


def _resolve_source(source):
    """A source in the template is an entry ref or its exact title, the one people see in the OS."""
    if Entry.objects.filter(ref=source).exists():
        return source
    refs = list(Entry.objects.filter(title__iexact=source).values_list("ref", flat=True)[:2])
    if len(refs) != 1:
        raise CaseError(f"No single entry is called {source!r}." if refs == [] else f"Several entries are called {source!r}: use its ref.")
    return refs[0]


def load_cases(rows, user=None):
    """Create the cases of the reference template (question, kind, department, product, sources, facts, notes).
    All or nothing: one bad row stops the load and every error is reported with its row number."""
    from os_ui.models import Product

    cases, errors = [], []
    for number, row in enumerate(rows, start=2):
        row = {key.strip().lower(): (value or "").strip() for key, value in row.items() if key}
        question = row.get("question", "")
        if not question or question.upper().startswith("EJEMPLO") or question.upper().startswith("EXAMPLE"):
            continue
        try:
            kind, department = row.get("kind", ""), row.get("department", "")
            if kind not in EvalCase.Kind.values:
                raise CaseError(f"kind must be one of {', '.join(EvalCase.Kind.values)}.")
            if department not in Department.values:
                raise CaseError(f"department must be one of {', '.join(Department.values)}.")
            product = None
            if row.get("product"):
                product = Product.objects.filter(Q(name__iexact=row["product"]) | Q(slug__iexact=row["product"])).first()
                if product is None:
                    raise CaseError(f"Unknown product {row['product']!r}.")
            refs = [_resolve_source(source) for source in _split(row.get("sources"))]
            facts = _split(row.get("facts"))
            check_case(kind, refs, facts)
        except CaseError as exc:
            errors.append(f"row {number}: {exc}")
            continue
        cases.append(EvalCase(question=question, kind=kind, department=department, product=product, expected_refs=refs, expected_facts=facts, notes=row.get("notes", ""), created_by=user))
    if errors:
        raise CaseError("\n".join(errors))
    return EvalCase.objects.bulk_create(cases)
