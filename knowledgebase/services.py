import math
from collections import Counter

from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from engineering.models import ArchitectureProposal
from handbook.models import HandbookArticle
from infra.alerts import raise_alert, resolve_alert
from infra.models import Alert
from orchestration.models import KnowledgeDocument
from os_ui.models import ProcessGuide
from work.models import Department

from knowledgebase import text
from knowledgebase.models import Chunk, Entry

K1, B = 1.2, 0.75
GITHUB_KIND = {"docs": Entry.Kind.DOCUMENTATION, "standards": Entry.Kind.STANDARDS, "guide": Entry.Kind.GUIDE}
# A repository path naming one of these words belongs to that department; any other repository document is engineering.
PATH_DEPARTMENTS = {
    Department.COMMERCIAL: ("commercial", "sales", "pricing", "proposal", "comercial", "ventas"),
    Department.FINANCE: ("finance", "billing", "invoice", "accounting", "finanzas", "facturacion"),
    Department.MARKETING: ("marketing", "campaign", "seo"),
    Department.DESIGN: ("design", "brand", "ux"),
    Department.CUSTOMER_SUCCESS: ("support", "onboarding", "help", "soporte"),
    Department.PRODUCT: ("product", "roadmap", "producto"),
    Department.OPERATIONS: ("operations", "infrastructure", "backup", "secrets", "operaciones"),
}
AGENT_SENSITIVITIES = (Entry.Sensitivity.PUBLIC, Entry.Sensitivity.INTERNAL)


def index_entry(entry):
    """Rebuild an entry's passages from its content."""
    with transaction.atomic():
        entry.chunks.all().delete()
        Chunk.objects.bulk_create(
            Chunk(entry=entry, position=index, text=passage, terms=" ".join(words), length=len(words))
            for index, passage in enumerate(text.chunks(f"{entry.title}\n\n{entry.content}"))
            for words in [text.terms(passage)]
        )
    return entry


def path_departments(path):
    words = set(text.WORD.findall(text.fold(path)))
    return [str(department) for department, hints in PATH_DEPARTMENTS.items() if words & set(hints)] or [str(Department.ENGINEERING)]


def _classify(entry, departments=(), company_wide=False):
    """Sync tags an entry only while nobody has classified it, so the owner's choice always wins."""
    if entry.classified or not (departments or company_wide):
        return
    entry.departments, entry.company_wide = list(departments), company_wide
    entry.save(update_fields=["departments", "company_wide"])


def _upsert(ref, departments=(), company_wide=False, **fields):
    entry, changed = _write(ref, **fields)
    _classify(entry, departments, company_wide)
    return entry, changed


def _write(ref, **fields):
    entry = Entry.objects.filter(ref=ref).first()
    if entry is not None and entry.title == fields["title"] and entry.content == fields["content"] and entry.url == fields.get("url", "") and entry.kind == fields["kind"]:
        if fields.get("source_updated_at") and entry.source_updated_at != fields["source_updated_at"]:
            entry.source_updated_at = fields["source_updated_at"]
            entry.save(update_fields=["source_updated_at"])
        return entry, False
    if entry is None:
        entry = Entry(ref=ref)
    for key, value in fields.items():
        setattr(entry, key, value)
    entry.save()
    index_entry(entry)
    return entry, True


def _github_kind(document):
    lowered = document.path.lower()
    if "/adr" in f"/{lowered}" or lowered.startswith("adr"):
        return Entry.Kind.ADR
    return GITHUB_KIND.get(document.kind, Entry.Kind.DOCUMENTATION)


def sync():
    """Mirror every synced source into the index; entries whose source is gone are dropped. Manual entries stay."""
    seen, changed = set(), 0
    from hub.models import Repository

    products = dict(Repository.objects.exclude(product=None).values_list("full_name", "product_id"))
    for document in KnowledgeDocument.objects.all():
        ref = f"github:{document.repository}/{document.path}"
        seen.add(ref)
        _, updated = _upsert(
            ref, source=Entry.Source.GITHUB, kind=_github_kind(document), title=document.title[:300], content=document.content,
            url=f"https://github.com/{document.repository}/blob/HEAD/{document.path}"[:400], product_id=products.get(document.repository), source_updated_at=document.indexed_at,
            departments=path_departments(document.path),
        )
        changed += updated
    for article in HandbookArticle.objects.all():
        ref = f"handbook:{article.slug}"
        seen.add(ref)
        content = "\n\n".join(filter(None, [article.summary_en, article.body_en, article.title_es, article.summary_es, article.body_es]))
        _, updated = _upsert(ref, source=Entry.Source.HANDBOOK, kind=Entry.Kind.HANDBOOK, title=article.title_en, content=content, url="", source_updated_at=article.updated_at, company_wide=True)
        changed += updated
    for guide in ProcessGuide.objects.prefetch_related("steps"):
        ref = f"process:{guide.pk}"
        seen.add(ref)
        content = "\n\n".join([guide.when_to_use, *(f"{step.position}. {step.content}" for step in guide.steps.all()), guide.related_links])
        _, updated = _upsert(ref, source=Entry.Source.PROCESS, kind=Entry.Kind.PROCEDURE, title=guide.title, content=content.strip(), url="")
        changed += updated
    for proposal in ArchitectureProposal.objects.filter(status=ArchitectureProposal.Status.ACCEPTED):
        ref = f"adr:{proposal.pk}"
        seen.add(ref)
        _, updated = _upsert(
            ref, source=Entry.Source.ADR, kind=Entry.Kind.ADR, title=f"ADR {proposal.adr_number:04d}: {proposal.title}"[:300], content=proposal.adr_markdown(),
            url="", product_id=proposal.product_id, source_updated_at=proposal.decided_at, departments=[str(Department.ENGINEERING)],
        )
        changed += updated
    removed, _ = Entry.objects.exclude(source=Entry.Source.MANUAL).exclude(ref__in=seen).delete()
    return {"changed": changed, "removed": removed, "entries": Entry.objects.count()}


def search(query, entries=None, limit=10, extra_terms=()):
    """BM25 ranking of passages; returns [(chunk, score)], best first, one passage per entry at most twice."""
    wanted = list(dict.fromkeys([*text.terms(query), *(term for word in extra_terms for term in text.terms(word))]))[:24]
    if not wanted:
        return []
    chunks = Chunk.objects.select_related("entry")
    if entries is not None:
        chunks = chunks.filter(entry__in=entries)
    total = chunks.count()
    if total == 0:
        return []
    average = sum(chunks.values_list("length", flat=True)) / total or 1
    condition = Q()
    for term in wanted:
        condition |= Q(terms__contains=term)
    candidates = list(chunks.filter(condition))
    frequency = Counter()
    counted = []
    for chunk in candidates:
        counts = Counter(chunk.terms.split())
        counted.append((chunk, counts))
        for term in wanted:
            if counts[term]:
                frequency[term] += 1
    scored = []
    for chunk, counts in counted:
        score = 0.0
        for term in wanted:
            tf = counts[term]
            if not tf:
                continue
            idf = math.log(1 + (total - frequency[term] + 0.5) / (frequency[term] + 0.5))
            score += idf * tf * (K1 + 1) / (tf + K1 * (1 - B + B * chunk.length / average))
        if score > 0:
            scored.append((chunk, score))
    scored.sort(key=lambda pair: (-pair[1], pair[0].entry_id, pair[0].position))
    shown, per_entry = [], Counter()
    for chunk, score in scored:
        if per_entry[chunk.entry_id] >= 2:
            continue
        per_entry[chunk.entry_id] += 1
        shown.append((chunk, round(score, 4)))
        if len(shown) >= limit:
            break
    return shown


def readable(user, entries=None):
    """Entries a person may read by sensitivity; the caller scopes them to the person's products. Applied before any
    search, so the agent never receives a passage the person could not open."""
    from governance.access import access_for
    from governance.models import Membership

    entries = Entry.objects.all() if entries is None else entries
    access = access_for(user)
    if access is None:
        return entries.none()
    if access.is_owner:
        return entries
    membership = Membership.objects.filter(user=user).only("departments").first()
    mine = set(membership.departments if membership else [])
    confidential = [
        pk for pk, departments, company_wide in Entry.objects.filter(sensitivity=Entry.Sensitivity.CONFIDENTIAL).values_list("pk", "departments", "company_wide")
        if company_wide or mine & set(departments)
    ]
    return entries.filter(Q(sensitivity__in=AGENT_SENSITIVITIES) | Q(pk__in=confidential))


def for_agents(entries=None):
    """What a business agent may read on its own: never confidential or owner-only entries."""
    entries = Entry.objects.all() if entries is None else entries
    return entries.filter(sensitivity__in=AGENT_SENSITIVITIES)


def unclassified():
    return Entry.objects.filter(company_wide=False, departments=[])


def check_classification():
    count = unclassified().count()
    if count:
        raise_alert("knowledge-unclassified", Alert.Kind.COMPLIANCE, f"{count} knowledge entries have no department", detail=", ".join(unclassified().values_list("title", flat=True)[:10])[:500], severity="low")
    else:
        resolve_alert("knowledge-unclassified")
    return count


def stale(today=None):
    today = today or timezone.localdate()
    return [entry for entry in Entry.objects.all() if entry.review_due is None or entry.review_due <= today]


def check_freshness(today=None):
    found = stale(today)
    if found:
        raise_alert("knowledge-freshness", Alert.Kind.COMPLIANCE, f"{len(found)} knowledge entries need a review", detail=", ".join(entry.title for entry in found[:10])[:500], severity="low")
    else:
        resolve_alert("knowledge-freshness")
    return len(found)


def mark_reviewed(entry):
    entry.reviewed_at = timezone.now()
    entry.save(update_fields=["reviewed_at"])
    return entry
