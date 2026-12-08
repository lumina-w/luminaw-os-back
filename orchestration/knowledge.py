"""Fetch the docs repositories, the standards repository and every repository's CLAUDE.md into a cache that
knowledgebase.sync mirrors into the one index agents read (knowledgebase.Entry)."""

import logging

from django.db.models import Q

from hub import github
from hub.models import Repository
from infra.models import DesignSystem

from orchestration.models import KnowledgeDocument

logger = logging.getLogger(__name__)

MAX_FILE_BYTES = 200_000
MAX_FILES_PER_REPO = 300
CONTEXT_CHARS = 60_000


def _kind_of(repo, standards_repos):
    if repo in standards_repos:
        return KnowledgeDocument.Kind.STANDARDS
    if repo.endswith("-docs"):
        return KnowledgeDocument.Kind.DOCS
    return None


def _title(path, text):
    for line in text.splitlines():
        if line.startswith("# "):
            return line[2:].strip()[:300]
    return path[:300]


def index(client_factory=github.GitHubClient):
    """Refresh the index. Returns the number of documents written, or None when GitHub is not configured."""
    if not github.configured():
        return None
    standards = set(DesignSystem.objects.filter(kind=DesignSystem.Kind.STANDARDS).exclude(repository="").values_list("repository", flat=True))
    written = 0
    with client_factory() as client:
        for repo in Repository.objects.filter(archived=False):
            kind = _kind_of(repo.full_name, standards)
            try:
                if kind:
                    paths = [path for path in client.tree(repo.full_name, repo.default_branch) if path.endswith(".md")][:MAX_FILES_PER_REPO]
                else:
                    kind, paths = KnowledgeDocument.Kind.GUIDE, ["CLAUDE.md"]
                seen = []
                for path in paths:
                    found = client.file_text(repo.full_name, path, ref=repo.default_branch)
                    if found is None:
                        continue
                    text, sha = found
                    if len(text.encode()) > MAX_FILE_BYTES:
                        continue
                    seen.append(path)
                    current = KnowledgeDocument.objects.filter(repository=repo.full_name, path=path).first()
                    if current and current.sha == sha:
                        continue
                    KnowledgeDocument.objects.update_or_create(
                        repository=repo.full_name, path=path, defaults={"kind": kind, "sha": sha, "title": _title(path, text), "content": text}
                    )
                    written += 1
                KnowledgeDocument.objects.filter(repository=repo.full_name).exclude(path__in=seen).delete()
            except github.GitHubError as exc:
                logger.warning("knowledge.index failed repo=%s error=%s", repo.full_name, exc)
    from knowledgebase import services as knowledgebase

    knowledgebase.sync()  # agents read the knowledge index, not this cache of GitHub files
    return written


def search(query, limit=20):
    terms = [term for term in query.split() if len(term) > 2][:6]
    documents = KnowledgeDocument.objects.all()
    for term in terms:
        documents = documents.filter(Q(title__icontains=term) | Q(content__icontains=term))
    return documents[:limit]


def context_for(product=None, query="", limit_chars=CONTEXT_CHARS, sources=None):
    """Text an agent reads, from the one knowledge index (knowledgebase.Entry): the product's entries first, then
    the passages that best match the query. Never confidential or owner-only entries. `sources` narrows it, for an
    agent whose text leaves the company."""
    from knowledgebase import services as knowledgebase

    entries = knowledgebase.for_agents()
    if sources:
        entries = entries.filter(source__in=sources)
    blocks, seen = [], set()
    if product is not None:
        for entry in entries.filter(product=product).order_by("kind", "title"):
            seen.add(entry.pk)
            blocks.append(f"## {entry.title} ({entry.ref})\n{entry.content}")
    if query:
        for chunk, _ in knowledgebase.search(query, entries.exclude(pk__in=seen), limit=10):
            blocks.append(f"## {chunk.entry.title} ({chunk.entry.ref})\n{chunk.text}")
    parts, used = [], 0
    for block in blocks:
        if used + len(block) > limit_chars:
            break
        parts.append(block)
        used += len(block)
    return "\n\n".join(parts)
