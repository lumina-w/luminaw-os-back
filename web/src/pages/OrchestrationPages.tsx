import { useEffect, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Heading,
  Input,
  Notice,
  Row,
  Text,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { apiMessage } from '../lib/work';
import type { Briefing, KnowledgeHit, KnowledgeSource, Objective } from '../types/api';

/** The orchestrator's part of an objective: ask for a plan, review it, approve it, read the report. */
export function ObjectivePlanPanel({
  objective,
  onChanged,
}: {
  objective: Objective;
  onChanged: () => void;
}) {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const o = t.orchestration;
  const owner = auth.user?.role === 'owner';
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    tone: 'info' | 'danger' | 'success';
    text: string;
  } | null>(null);

  async function propose() {
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiRequest<{ queued?: boolean }>(
        `/api/v1/objectives/${objective.id}/plan/`,
        { method: 'POST', body: '{}' },
      );
      if (result?.queued) setMessage({ tone: 'info', text: o.planQueued });
      onChanged();
    } catch (err) {
      setMessage({ tone: 'danger', text: apiMessage(err, t.work.actionError) });
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiRequest<{ tasks: number; dispatched: number[] }>(
        `/api/v1/objectives/${objective.id}/approve-plan/`,
        { method: 'POST', body: '{}' },
      );
      setMessage({
        tone: 'success',
        text: o.planApproved
          .replace('{tasks}', String(result.tasks))
          .replace('{dispatched}', String(result.dispatched.length)),
      });
      onChanged();
    } catch (err) {
      setMessage({ tone: 'danger', text: apiMessage(err, t.work.actionError) });
    } finally {
      setBusy(false);
    }
  }

  const canPlan = owner && (objective.status === 'draft' || objective.status === 'proposed');

  return (
    <div className="grid gap-(--w-space-4)">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      {canPlan && (
        <div className="flex flex-wrap gap-(--w-space-2)">
          <Button
            type="button"
            variant="secondary"
            icon="paper-plane-tilt"
            loading={busy}
            loadingLabel={o.planning}
            onClick={() => void propose()}
          >
            {o.proposePlan}
          </Button>
        </div>
      )}
      {objective.status === 'proposed' && objective.plan && (
        <Card as="section" className="grid gap-(--w-space-3) wrap-anywhere">
          <Heading level={3} variant="heading-xs">
            {o.plan}
          </Heading>
          <Text variant="body-sm">{objective.plan.summary}</Text>
          <ol className="grid gap-(--w-space-3)">
            {objective.plan.tasks.map((item) => (
              <li key={item.key} className="grid gap-(--w-space-1)">
                <div className="flex flex-wrap items-center gap-(--w-space-2)">
                  <Text variant="label-md">{`${item.key}. ${item.title}`}</Text>
                  <Badge>{t.work.departments[item.department] ?? item.department}</Badge>
                  <Badge>{item.agent ?? o.forPerson}</Badge>
                  {item.depends_on.length > 0 && (
                    <Badge>{o.waitsFor.replace('{keys}', item.depends_on.join(', '))}</Badge>
                  )}
                </div>
                {item.description && <Text variant="body-sm">{item.description}</Text>}
                <ul className="grid gap-(--w-space-1)">
                  {item.acceptance_criteria.map((line) => (
                    <li key={line}>
                      <Text variant="caption" tone="secondary">{`✓ ${line}`}</Text>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          {owner && (
            <div>
              <Button
                type="button"
                icon="check"
                loading={busy}
                loadingLabel={o.approving}
                onClick={() => void approve()}
              >
                {o.approvePlan}
              </Button>
            </div>
          )}
        </Card>
      )}
      {objective.report && (
        <Card as="section" className="grid gap-(--w-space-2)">
          <Heading level={3} variant="heading-xs">
            {o.report}
          </Heading>
          <Text variant="body-sm" className="whitespace-pre-wrap">
            {objective.report}
          </Text>
        </Card>
      )}
    </div>
  );
}

/** The latest daily briefing, for the owner and read-only users. */
export function BriefingPanel() {
  const { locale, t } = useLanguage();
  const { auth } = useAuth();
  const o = t.orchestration;
  const days = new Intl.DateTimeFormat(locale, { dateStyle: 'full' });
  const [briefing, setBriefing] = useState<Briefing | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<Briefing[]>('/api/v1/briefings/', { signal: request.signal })
      .then((data) => {
        if (!request.signal.aborted) setBriefing(Array.isArray(data) ? (data[0] ?? null) : null);
      })
      .catch(() => {
        if (!request.signal.aborted) setBriefing(null);
      });
    return () => request.abort();
  }, []);

  async function write() {
    setBusy(true);
    try {
      setBriefing(
        await apiRequest<Briefing>('/api/v1/briefings/compose/', { method: 'POST', body: '{}' }),
      );
    } finally {
      setBusy(false);
    }
  }

  if (briefing === undefined) return null;

  return (
    <Card as="section" className="grid gap-(--w-space-3) wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
        <Heading level={2} variant="heading-sm">
          {o.briefing}
        </Heading>
        {auth.user?.role === 'owner' && (
          <Button
            type="button"
            size="compact"
            variant="secondary"
            icon="arrow-bend-down-right"
            loading={busy}
            loadingLabel={t.work.saving}
            onClick={() => void write()}
          >
            {o.writeBriefing}
          </Button>
        )}
      </div>
      {briefing === null ? (
        <Text tone="secondary">{o.noBriefing}</Text>
      ) : (
        <>
          <div className="flex flex-wrap gap-(--w-space-2)">
            <Badge>{days.format(new Date(`${briefing.date}T12:00:00`))}</Badge>
            <Badge>{briefing.written_by_agent ? o.writtenByAgent : o.fromFacts}</Badge>
            {briefing.emailed_to.length > 0 && (
              <Badge>{o.emailedTo.replace('{to}', briefing.emailed_to.join(', '))}</Badge>
            )}
          </div>
          <Text variant="body-sm" className="whitespace-pre-wrap">
            {briefing.summary}
          </Text>
        </>
      )}
    </Card>
  );
}

/** Knowledge, indexed sources tab: what agents read, and a search over it. */
export function KnowledgePage() {
  const { locale, t } = useLanguage();
  const { auth } = useAuth();
  const o = t.orchestration;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const [sources, setSources] = useState<KnowledgeSource[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<KnowledgeHit[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    apiRequest<{ sources: KnowledgeSource[] }>('/api/v1/knowledge/')
      .then((body) => setSources(body.sources))
      .catch(() => setFailed(true));
  }, [revision]);

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!query.trim()) return setHits(null);
    const body = await apiRequest<{ results: KnowledgeHit[] }>(
      `/api/v1/knowledge/?q=${encodeURIComponent(query.trim())}`,
    );
    setHits(body.results);
  }

  async function refresh() {
    setMessage(null);
    try {
      await apiRequest('/api/v1/knowledge/index/', { method: 'POST', body: '{}' });
      setRevision((previous) => previous + 1);
    } catch (err) {
      setMessage(apiMessage(err, t.work.actionError));
    }
  }

  if (failed) return <Notice tone="danger">{t.work.loadError}</Notice>;
  if (!sources) return <LoadingPage />;

  return (
    <div className="grid gap-(--w-space-6)">
      <form className="flex flex-wrap items-end gap-(--w-space-3)" onSubmit={search}>
        <Field label={o.knowledgeSearch}>
          {(control) => (
            <Input
              {...control}
              name="q"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          )}
        </Field>
        <Button type="submit" variant="secondary" icon="magnifying-glass">
          {o.search}
        </Button>
        {auth.user?.role === 'owner' && (
          <Button
            type="button"
            variant="ghost"
            icon="arrow-bend-down-right"
            onClick={() => void refresh()}
          >
            {o.refreshIndex}
          </Button>
        )}
      </form>
      {message && <Notice tone="danger">{message}</Notice>}
      {hits !== null ? (
        hits.length === 0 ? (
          <EmptyState title={o.noResults} />
        ) : (
          <div className="grid gap-(--w-space-3)">
            {hits.map((hit) => (
              <Card
                key={`${hit.repository}/${hit.path}`}
                className="grid gap-(--w-space-2) wrap-anywhere"
              >
                <Heading level={2} variant="heading-xs">
                  {hit.title}
                </Heading>
                <Text variant="caption" tone="secondary">{`${hit.repository}/${hit.path}`}</Text>
                <Text variant="body-sm">{hit.snippet}</Text>
              </Card>
            ))}
          </div>
        )
      ) : sources.length === 0 ? (
        <EmptyState title={o.indexEmpty} />
      ) : (
        <Card as="section">
          <ul>
            {sources.map((source) => (
              <li key={source.repository}>
                <Row label={source.repository} className="flex-wrap wrap-anywhere">
                  <Text variant="caption">
                    {[
                      o.kinds[source.kind],
                      o.documents.replace('{count}', String(source.documents)),
                      o.indexedAt.replace('{date}', dates.format(new Date(source.indexed_at))),
                    ].join(' · ')}
                  </Text>
                </Row>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
