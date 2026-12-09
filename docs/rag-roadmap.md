# RAG roadmap: a knowledge agent that never answers without proof

Goal: the orchestrator answers any question about the business (commercial, finance, engineering, every department)
and runs tasks on top of those answers, taking each fact from the right place and never inventing one.

## The guarantee

A language model cannot be made error-free on its own. What this plan guarantees instead is enforced by code, not by
the prompt: **the agent never states something it cannot back with a verifiable source; when it cannot, it says the
sources do not hold the answer and the question is recorded as a gap.** Errors turn into "I don't know", which a person
can fix by writing the missing document, instead of turning into invented facts.

Two kinds of question, two paths:

| Question | Path | Why |
|---|---|---|
| "What is the policy for...", "how do we...", "what did we decide about..." | Retrieval over `knowledgebase` entries, with mandatory citations | Text: policies, procedures, contracts, ADRs, manuals |
| "How much...", "how many...", "what is the status of..." | Read-only tools over the live models (`finance`, `commercial`, `executive`, `support`, `projects`, `integrations`) | Figures change daily; a document holding last month's revenue would be cited as today's |

## Starting point

- `knowledgebase/`: `Entry` (kind, source, product, owner, review dates), `Chunk` (passages with normalized terms),
  BM25 search scoped to the member's products, and the knowledge agent, which already refuses an answer citing a passage
  it was not given and records `answered=False` when the sources do not hold the answer.
- `orchestration/knowledge.py`: a second index (`KnowledgeDocument`) of repository docs that `knowledgebase.sync`
  mirrors into `Entry`.
- No department, service or client on an entry, no sensitivity level, no live-data tools for the agent, no
  measurement of how often it is right.

## Phases

Each phase is one PR against `dev`. A phase is done when its exit criterion holds on the evaluation of Phase 0.

### Phase 0: measure before building (this PR)

- `EvalCase`: the reference set. Each case has a question, its kind (`document`, `data` or `unanswerable`), its
  department, optional product, the entries that hold the answer (`expected_refs`) and the phrases or figures a right
  answer must contain (`expected_facts`). Questions of the `unanswerable` kind are traps: the right answer is a refusal.
- The set lives in the database and is owner only (`/api/v1/knowledge/eval-cases/`), because it holds business facts
  and the repository is public. It never goes into a fixture or a committed file.
- `EvalRun` and `EvalResult` (`knowledgebase/evaluation.py`): a **retrieval** run only searches and measures whether an
  expected entry was among the passages the agent would get (free, no Claude call); a **full** run also asks the agent
  and scores each answer.
- Metrics per run: retrieval recall, accuracy (overall and per department), right refusals on traps, invented answers
  (a trap answered), citation precision, answers carrying a figure found in none of their cited passages, errors and
  cost.
- How to run it: `python manage.py evaluate_knowledge` (retrieval) or `--full`; from the API,
  `POST /api/v1/knowledge/eval-runs/` with `mode` `retrieval` (answers at once) or `full` (queued as the
  `knowledgebase.evaluate` action, one attempt, since a retry would pay again).
- Exit: 20 to 30 cases per department written by the owner and a first full run stored as the baseline. Data
  questions are expected to fail at this point: there are no tools yet.

### Phase 1: tags and permissions (this PR)

- `Entry` gains `departments` (empty and not `company_wide` means not classified yet), `company_wide`, `services`,
  `clients` (reusing `os_ui.Service` and `os_ui.Client`) and `sensitivity`: public, internal (the default),
  confidential (only people whose `Membership.departments` include one of the entry's) and owner only.
- Permissions filter **before** search: the agent never receives a passage the asking person could not open.
- One index: `orchestration/knowledge.py` keeps `KnowledgeDocument` only as a cache of GitHub files; `context_for`, used
  by every business agent, reads `Entry` (public and internal only) and `index()` runs `knowledgebase.sync` after it.
  The lead outreach, whose text reaches people outside the company, keeps reading repository docs only.
- Sync tags an entry from its source only while it is unclassified, so the owner's classification always wins:
  repository paths by keyword (commercial, finance, marketing, design, support, product, operations; otherwise
  engineering), the handbook company-wide, ADRs engineering. Procedures and manual entries wait for the owner:
  `/api/v1/knowledge/entries/?unclassified=true` and the daily `knowledge-unclassified` alert.
- Exit: every entry tagged; a test proves a person without access gets no confidential passage, directly or inside
  an answer.

### Phase 2: live-data tools

- Typed, read-only tools per module, for example `finance.revenue(period)`, `finance.invoices(client, status)`,
  `commercial.pipeline(client)`, `executive.kpis(period)`, `support.tickets(client, status)`. Each checks the asking
  person's access and returns structured data plus its origin (model, filters, time of the query).
- **The model never writes a figure.** The answer carries placeholders (`{{revenue.total}}`) that code fills with the
  exact value the tool returned. Every call is recorded.
- Exit: zero figures in answers that differ from the database on the data cases.

### Phase 3: source catalog and router

- A catalog of sources: each domain, the questions it answers, the tool or the entry filters to use.
- The orchestrator first classifies the question with a structured output: path (document, data or both), department,
  product, client, period. When something needed is missing ("which client?"), it asks instead of guessing.
- Exit: the router picks the right path and filters on at least 95% of the reference set.

### Phase 4: verified answers

- Every claim carries a citation with a literal quote from its passage.
- A verifier in code checks that each quote exists verbatim in its passage, that the passage was allowed for the
  person, and that every figure matches a tool output. A failed check rejects the answer; after one retry the agent
  answers that the sources do not hold it, and the question is stored as a gap.
- Entries past their review date are flagged as possibly outdated in the answer.
- Exit: zero claims without a valid citation and at least 95% right refusals on the traps.

### Phase 5: better retrieval

- Hybrid search: the current BM25 terms plus embeddings stored with `pgvector`, then a reranker over the candidates.
- Provider: Voyage AI, the one Anthropic recommends. `voyage-4` costs 0.06 USD per million tokens and every account gets
  its first 200 million tokens free; indexing every document once is about 3 million tokens, so the index costs
  nothing for years. The reranker's free tier is unclear on Voyage's own pages and is checked when this phase starts.
- Chunks follow document sections and keep their heading as context.
- Exit: recall and accuracy above Phase 4 with no drop in right refusals.

### Phase 6: operation

- The retrieval evaluation runs in CI against a synthetic corpus; a change that lowers its figures does not merge.
- Gaps are assigned weekly to the owner of the department so the missing document gets written.
- A panel in the OS front: accuracy over time, open gaps, stale entries.

## Order

Phases 0 and 1 first. Phases 2 and 3 can run in parallel. Phase 4 needs both. Phase 5 only if the evaluation shows
retrieval is the bottleneck.
