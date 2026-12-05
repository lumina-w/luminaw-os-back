import { useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Heading,
  Input,
  Notice,
  StatusBadge,
  Text,
  TextLink,
  Textarea,
} from '@lumina-w/w-ui';
import { RecordCards } from '../components/platform/RecordCards';
import { Moves, useDates, useProductChoices } from '../components/platform/shared';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { apiMessage } from '../lib/work';
import type { KnowledgeAnswer, KnowledgeEntry, KnowledgePassage } from '../types/api';

/** Every knowledge entry with its kind, source and review date; the owner writes policies, manuals and context. */
export function KnowledgeLibraryPage({ stale = false }: { stale?: boolean }) {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const k = t.phase4.knowledge;
  const dates = useDates();
  const owner = auth.user?.role === 'owner';
  const products = useProductChoices(k.company);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  async function sync() {
    setMessage(null);
    try {
      const result = await apiRequest<{ changed: number; removed: number; entries: number }>(
        '/api/v1/knowledge/entries/sync/',
        { method: 'POST', body: '{}' },
      );
      setMessage({
        tone: 'success',
        text: k.synced
          .replace('{entries}', String(result.entries))
          .replace('{changed}', String(result.changed)),
      });
      setRevision((previous) => previous + 1);
    } catch (err) {
      setMessage({ tone: 'danger', text: apiMessage(err, t.work.actionError) });
    }
  }

  return (
    <div className="grid gap-(--w-space-4)">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <RecordCards<KnowledgeEntry>
        url={stale ? '/api/v1/knowledge/entries/?stale=true' : '/api/v1/knowledge/entries/'}
        createUrl={stale ? undefined : '/api/v1/knowledge/entries/'}
        createLabel={k.addEntry}
        revision={revision}
        initial={{ kind: 'policy', review_every_days: '180' }}
        toolbar={
          owner && !stale ? (
            <Button type="button" variant="secondary" icon="copy" onClick={() => void sync()}>
              {k.rebuild}
            </Button>
          ) : undefined
        }
        fields={[
          { name: 'title', label: k.title, required: true, max: 300 },
          {
            name: 'kind',
            label: k.kind,
            kind: 'select',
            options: (['policy', 'manual', 'context', 'procedure'] as const).map((value) => ({
              value,
              label: k.kinds[value],
            })),
          },
          { name: 'content', label: k.content, kind: 'textarea', required: true },
          { name: 'product', label: k.product, kind: 'select', options: products, numeric: true },
          { name: 'url', label: k.url, kind: 'url', max: 400 },
          { name: 'review_every_days', label: k.reviewEvery, kind: 'number', numeric: true },
        ]}
        emptyText={stale ? k.noneStale : k.noEntries}
        render={(entry, reload) => {
          const due = entry.review_due === null || entry.review_due <= today;
          return {
            title: entry.url ? (
              <TextLink href={entry.url} target="_blank" rel="noreferrer">
                {entry.title}
              </TextLink>
            ) : (
              entry.title
            ),
            badge: (
              <StatusBadge tone={due ? 'warning' : 'success'}>
                {due ? k.reviewDue : k.current}
              </StatusBadge>
            ),
            body: (
              <>
                <div className="flex flex-wrap gap-(--w-space-2)">
                  <Badge>{k.kinds[entry.kind]}</Badge>
                  <Badge>{k.sources[entry.source]}</Badge>
                  {entry.product_name && <Badge>{entry.product_name}</Badge>}
                </div>
                <Text variant="caption" tone="secondary">
                  {[
                    entry.owner_name,
                    entry.review_due && k.nextReview.replace('{date}', dates.day(entry.review_due)),
                    entry.reviewed_at &&
                      k.reviewedOn.replace('{date}', dates.day(entry.reviewed_at)),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                {owner && (
                  <Moves
                    onDone={reload}
                    moves={[
                      {
                        key: 'reviewed',
                        label: k.markReviewed,
                        url: `/api/v1/knowledge/entries/${entry.id}/reviewed/`,
                      },
                    ]}
                  />
                )}
              </>
            ),
          };
        }}
      />
    </div>
  );
}

/** Search the knowledge base, or ask the knowledge agent for an answer with cited sources. */
export function KnowledgeAskPage() {
  const { t } = useLanguage();
  const k = t.phase4.knowledge;
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<KnowledgePassage[] | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<KnowledgeAnswer | null>(null);
  const [busy, setBusy] = useState<'search' | 'ask' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setBusy('search');
    setError(null);
    try {
      setHits(
        await apiRequest<KnowledgePassage[]>(
          `/api/v1/knowledge/search/?q=${encodeURIComponent(query.trim())}`,
        ),
      );
    } catch (err) {
      setError(apiMessage(err, t.work.loadError));
    } finally {
      setBusy(null);
    }
  }

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (!question.trim()) return;
    setBusy('ask');
    setError(null);
    setAnswer(null);
    try {
      setAnswer(
        await apiRequest<KnowledgeAnswer>('/api/v1/knowledge/ask/', {
          method: 'POST',
          body: JSON.stringify({ question: question.trim() }),
        }),
      );
    } catch (err) {
      setError(apiMessage(err, t.work.actionError));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-(--w-space-6)">
      {error && <Notice tone="danger">{error}</Notice>}
      <Card as="section" className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-xs">
          {k.ask}
        </Heading>
        <form className="grid gap-(--w-space-3)" onSubmit={ask}>
          <Field label={k.question} helper={k.askHelp}>
            {(control) => (
              <Textarea
                {...control}
                name="question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
              />
            )}
          </Field>
          <div>
            <Button
              type="submit"
              icon="cpu"
              disabled={!question.trim()}
              disabledReason={t.common.completeFields}
              loading={busy === 'ask'}
              loadingLabel={t.work.saving}
            >
              {k.askButton}
            </Button>
          </div>
        </form>
        {answer && (
          <div className="grid gap-(--w-space-2) wrap-anywhere">
            {!answer.answered && <Notice tone="info">{k.notCovered}</Notice>}
            <Text variant="body-sm" className="whitespace-pre-wrap">
              {answer.answer}
            </Text>
            {answer.citations.map((citation) => (
              <Text key={citation.n} variant="caption" tone="secondary">
                {citation.url ? (
                  <TextLink href={citation.url} target="_blank" rel="noreferrer">
                    {`[${citation.n}] ${citation.title}`}
                  </TextLink>
                ) : (
                  `[${citation.n}] ${citation.title}`
                )}
              </Text>
            ))}
          </div>
        )}
      </Card>
      <Card as="section" className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-xs">
          {k.search}
        </Heading>
        <form className="flex flex-wrap items-end gap-(--w-space-3)" onSubmit={search}>
          <Field label={k.terms}>
            {(control) => (
              <Input
                {...control}
                name="q"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            )}
          </Field>
          <Button
            type="submit"
            icon="magnifying-glass"
            variant="secondary"
            disabled={!query.trim()}
            disabledReason={t.common.completeFields}
            loading={busy === 'search'}
            loadingLabel={t.work.saving}
          >
            {k.searchButton}
          </Button>
        </form>
        {hits !== null &&
          (hits.length === 0 ? (
            <EmptyState title={k.noHits} />
          ) : (
            hits.map((hit) => (
              <div key={hit.chunk} className="grid gap-(--w-space-1) wrap-anywhere">
                <div className="flex flex-wrap items-center gap-(--w-space-2)">
                  <Text variant="label-md">{hit.title}</Text>
                  <Badge>{k.kinds[hit.kind]}</Badge>
                </div>
                <Text variant="body-sm" className="whitespace-pre-wrap">
                  {hit.text}
                </Text>
              </div>
            ))
          ))}
      </Card>
    </div>
  );
}
