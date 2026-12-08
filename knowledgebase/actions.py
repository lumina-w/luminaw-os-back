"""The knowledge agent answers from the index only and cites every source it uses; an answer citing anything else
is refused. Without the agent, search still works for people."""

from pydantic import BaseModel, ConfigDict

from orchestration import claude
from work.actions import ActionError, Param, register

from knowledgebase import services
from knowledgebase.models import Question

PASSAGES = 8
MIN_HITS = 1  # expand only when the question finds nothing, often a different language


class Keywords(BaseModel):
    model_config = ConfigDict(extra="forbid")

    keywords: list[str]


class Answer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    answer: str
    citations: list[int]
    answered: bool


class UncitedAnswer(claude.AgentRunError):
    """The agent cited a source it was not given."""


def ask(question, user=None, entries=None, client=None):
    agent = claude.worker_agent("knowledge")
    hits = services.search(question, entries, limit=PASSAGES)
    if len(hits) < MIN_HITS:
        expansion, _ = claude.ask(
            agent, f"Question: {question}\n\nGive up to 12 search keywords in English and Spanish (synonyms, translations, related terms) to find the internal documents that answer it.",
            Keywords, title="Knowledge search terms", client=client, action="agents.knowledge_answer",
        )
        hits = services.search(question, entries, limit=PASSAGES, extra_terms=expansion.keywords[:12])
    sources = "\n\n".join(f"[{index}] {chunk.entry.title} ({chunk.entry.get_kind_display()})\n{chunk.text}" for index, (chunk, _) in enumerate(hits, start=1))
    prompt = (
        f"Question: {question}\n\nInternal sources:\n{sources or '(none found)'}\n\n"
        "Answer only from these sources, in the language of the question. Cite each source you use by its number in "
        "brackets, for example [2], and list those numbers in citations. If the sources do not answer it, say so, set "
        "answered to false and leave citations empty. Never use outside knowledge."
    )
    answer, run = claude.ask(agent, prompt, Answer, title=f"Knowledge: {question[:120]}", client=client, action="agents.knowledge_answer")
    cited = sorted(set(answer.citations))
    if any(number < 1 or number > len(hits) for number in cited):
        raise UncitedAnswer("The answer cited a source it was not given.")
    if answer.answered and not cited:
        raise UncitedAnswer("The answer cited a source it was not given.")
    citations = [{"n": number, "entry": hits[number - 1][0].entry_id, "title": hits[number - 1][0].entry.title, "url": hits[number - 1][0].entry.url, "chunk": hits[number - 1][0].pk} for number in cited]
    return Question.objects.create(question=question, answer=answer.answer, citations=citations, answered=answer.answered and bool(citations), asked_by=user, run=run)


@register("knowledgebase.sync", label="Rebuild the knowledge index", description="Mirrors docs, handbook, procedures and accepted ADRs into the knowledge index.")
def sync(task, params):
    return services.sync()


@register("knowledgebase.check_freshness", label="Check knowledge freshness", description="Raises an alert listing knowledge entries past their review date.")
def check_freshness(task, params):
    return {"stale": services.check_freshness()}


@register(
    "knowledgebase.evaluate", label="Evaluate the knowledge agent",
    description="Runs the reference set: retrieval only, or full to also ask the agent (Claude API cost).",
    params={"mode": Param("str", "retrieval or full", required=False)},
)
def evaluate(task, params):
    from knowledgebase import evaluation
    from knowledgebase.models import EvalRun

    mode = params.get("mode") or EvalRun.Mode.RETRIEVAL
    if mode not in EvalRun.Mode.values:
        raise ActionError("mode must be retrieval or full.")
    run = evaluation.run(mode, user=task.created_by)
    return {"run": run.pk, **run.metrics}
