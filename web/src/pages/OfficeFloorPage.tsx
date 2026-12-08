import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Field,
  Heading,
  Notice,
  Select,
  StatusBadge,
  Text,
  TextLink,
  Textarea,
} from '@lumina-w/w-ui';
import { LoadingPage } from '@/components/layout/LoadingPage';
import { OfficeScene } from '@/components/office/OfficeScene';
import { SceneBoundary } from '@/components/office/SceneBoundary';
import { canRender3d } from '@/components/office/webgl';

const Office3D = lazy(() => import('@/components/office/Office3D'));
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { apiRequest } from '@/lib/api';
import { apiMessage } from '@/lib/work';
import type { AgentMessage, FloorAgent, OfficeFloor } from '@/types/api';

export const FLOOR_REFRESH_MS = 3000;

const STATE_TONES = {
  idle: 'neutral',
  queued: 'warning',
  working: 'success',
  paused: 'danger',
} as const;

function fill(template: string, values: Record<string, string | number | null | undefined>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));
}

/** Polls `path` every few seconds; `revision` forces an immediate reload after a write. */
function usePolling<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!path) return;
    const request = new AbortController();
    apiRequest<T>(path, { signal: request.signal })
      .then((body) => {
        if (request.signal.aborted) return;
        setData(body);
        setFailed(false);
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      });
    const timer = window.setTimeout(() => setRevision((value) => value + 1), FLOOR_REFRESH_MS);
    return () => {
      request.abort();
      window.clearTimeout(timer);
    };
  }, [path, revision]);

  useEffect(() => setData(null), [path]);

  return { data, failed, reload: useCallback(() => setRevision((value) => value + 1), []) };
}

/** The office drawn as a floor plan with its agents, plus the conversation with the chosen one. */
export function OfficeFloorPage() {
  const { t } = useLanguage();
  const f = t.office.floor;
  const { data, failed, reload } = usePolling<OfficeFloor>('/api/v1/office/floor/');
  const [selected, setSelected] = useState<number | null>(null);

  if (!data) return failed ? <Notice tone="danger">{t.office.loadError}</Notice> : <LoadingPage />;

  const say = (message: AgentMessage) =>
    message.kind === 'text'
      ? message.text
      : fill(f.kinds[message.kind], { ...message.params, title: message.params.title ?? '' });
  const describe = (agent: FloorAgent) =>
    `${fill(f.talkTo, { name: agent.name })}. ${agent.job_title}. ${f.states[agent.state]}`;
  const agent = data.agents.find((item) => item.id === selected) ?? null;

  return (
    <div className="grid gap-(--w-space-6)">
      {data.agents_paused && <Notice tone="warning">{t.agents.allPaused}</Notice>}
      {failed && <Notice tone="danger">{t.office.loadError}</Notice>}
      <div className="grid gap-(--w-space-6) xl:grid-cols-3">
        <Card as="section" className="grid content-start gap-(--w-space-3) xl:col-span-2">
          <Heading level={2} variant="heading-xs">
            {f.title}
          </Heading>
          {data.agents.length === 0 ? (
            <EmptyState title={f.empty} level={3} />
          ) : (
            <FloorScene
              agents={data.agents}
              messages={data.messages}
              now={new Date(data.generated_at).getTime()}
              selected={selected}
              onSelect={(item) => setSelected(item.id === selected ? null : item.id)}
              describe={describe}
              say={say}
            />
          )}
        </Card>
        {agent ? (
          <AgentChat
            key={agent.id}
            agent={agent}
            repositories={data.repositories}
            say={say}
            onSent={reload}
          />
        ) : (
          <Channel messages={data.messages} say={say} />
        )}
      </div>
    </div>
  );
}

type SceneProps = Parameters<typeof OfficeScene>[0];

/** The 3D office where the browser can draw it, the flat SVG floor otherwise or if it fails. */
function FloorScene(props: SceneProps) {
  const { t } = useLanguage();
  const [webgl] = useState(canRender3d);
  const flat = <OfficeScene {...props} />;
  if (!webgl) return flat;
  return (
    <SceneBoundary fallback={flat}>
      <Suspense fallback={<Text tone="secondary">{t.office.floor.loading3d}</Text>}>
        <Office3D {...props} />
      </Suspense>
    </SceneBoundary>
  );
}

function MessageList({
  messages,
  say,
  empty,
}: {
  messages: AgentMessage[];
  say: (message: AgentMessage) => string;
  empty: string;
}) {
  const { locale, t } = useLanguage();
  const times = new Intl.DateTimeFormat(locale, { timeStyle: 'short' });
  const end = useRef<HTMLLIElement>(null);
  const last = messages.at(-1)?.id;

  useEffect(() => end.current?.scrollIntoView?.({ block: 'nearest' }), [last]);

  if (messages.length === 0) return <Text tone="secondary">{empty}</Text>;
  return (
    <ul className="grid max-h-[28rem] gap-(--w-space-3) overflow-y-auto" aria-live="polite">
      {messages.map((message) => {
        const mine = message.direction === 'to_agent';
        const who = mine ? (message.author ?? t.office.floor.you) : message.agent_name;
        return (
          <li
            key={message.id}
            className={`flex gap-(--w-space-2) ${mine ? 'flex-row-reverse' : ''}`}
          >
            <Avatar name={who} size="sm" />
            <div className="grid gap-(--w-space-0-5) rounded-(--w-radius-surface) border border-(--w-color-border-default) bg-(--w-color-bg-surface) px-(--w-space-3) py-(--w-space-2)">
              <Text variant="caption" tone="secondary">
                {who} · {times.format(new Date(message.created_at))}
              </Text>
              <Text variant="body-sm" className="wrap-anywhere whitespace-pre-line">
                {say(message)}
              </Text>
              {message.url && (
                <TextLink href={message.url} target="_blank" rel="noreferrer">
                  {t.office.floor.openOnGitHub}
                </TextLink>
              )}
            </div>
          </li>
        );
      })}
      <li ref={end} aria-hidden="true" />
    </ul>
  );
}

/** What every agent said lately, newest last: the office's shared channel. */
function Channel({
  messages,
  say,
}: {
  messages: AgentMessage[];
  say: (message: AgentMessage) => string;
}) {
  const { t } = useLanguage();
  return (
    <Card as="section" className="grid content-start gap-(--w-space-3)">
      <Heading level={2} variant="heading-xs">
        {t.office.floor.channel}
      </Heading>
      <MessageList
        messages={[...messages].reverse()}
        say={say}
        empty={t.office.floor.channelEmpty}
      />
    </Card>
  );
}

function AgentChat({
  agent,
  repositories,
  say,
  onSent,
}: {
  agent: FloorAgent;
  repositories: string[];
  say: (message: AgentMessage) => string;
  onSent: () => void;
}) {
  const { t } = useLanguage();
  const f = t.office.floor;
  const { auth } = useAuth();
  const owner = auth.user?.role === 'owner';
  const thread = usePolling<AgentMessage[]>(`/api/v1/office/agents/${agent.id}/messages/`);
  const [text, setText] = useState('');
  const [repository, setRepository] = useState(agent.default_repository);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const pickRepository = agent.runtime === 'github';
  const needsRepository = pickRepository && !agent.run && !agent.default_repository;
  const repositoryOptions = [
    ...(agent.run
      ? [
          {
            value: '',
            label: fill(f.repositoryCurrent, { repository: agent.run.repository ?? '' }),
          },
        ]
      : []),
    ...repositories.map((name) => ({ value: name, label: name })),
  ];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setError('');
    try {
      await apiRequest(`/api/v1/office/agents/${agent.id}/messages/`, {
        method: 'POST',
        body: JSON.stringify({ text, repository }),
      });
      setText('');
      thread.reload();
      onSent();
    } catch (err) {
      setError(apiMessage(err, f.sendError));
    } finally {
      setSending(false);
    }
  };

  return (
    <Card as="section" className="grid content-start gap-(--w-space-4)">
      <div className="flex items-center gap-(--w-space-3)">
        <Avatar name={agent.name} size="md" />
        <div className="grid">
          <Heading level={2} variant="heading-xs">
            {fill(f.chatTitle, { name: agent.name })}
          </Heading>
          <Text variant="caption" tone="secondary">
            {agent.job_title}
          </Text>
        </div>
        <StatusBadge tone={STATE_TONES[agent.state]} className="ml-auto">
          {f.states[agent.state]}
        </StatusBadge>
      </div>
      {agent.run && (
        <Text variant="body-sm">
          {fill(f.currentTask, { title: agent.run.title })}{' '}
          {agent.run.url && (
            <TextLink href={agent.run.url} target="_blank" rel="noreferrer">
              {f.openOnGitHub}
            </TextLink>
          )}
        </Text>
      )}
      {thread.data ? (
        <MessageList messages={thread.data} say={say} empty={f.threadEmpty} />
      ) : (
        <LoadingPage />
      )}
      {owner ? (
        <form className="grid gap-(--w-space-3)" onSubmit={submit}>
          {error && <Notice tone="danger">{error}</Notice>}
          {pickRepository && (
            <Field
              label={f.repository}
              required={needsRepository}
              helper={agent.run ? f.repositoryHelper : undefined}
            >
              {(control) => (
                <Select
                  {...control}
                  options={repositoryOptions}
                  value={repository}
                  onValueChange={setRepository}
                  placeholder={f.repositoryPlaceholder}
                  emptyText={f.repositoryEmpty}
                />
              )}
            </Field>
          )}
          <Field label={f.message} helper={agent.run ? f.messageHelper : undefined}>
            {(control) => (
              <Textarea
                {...control}
                rows={3}
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            )}
          </Field>
          <Button
            type="submit"
            icon="paper-plane-tilt"
            loading={sending}
            loadingLabel={f.sending}
            disabled={!text.trim() || (needsRepository && !repository)}
            disabledReason={t.common.completeFields}
          >
            {f.send}
          </Button>
        </form>
      ) : (
        <Text variant="caption" tone="secondary">
          {f.onlyOwner}
        </Text>
      )}
    </Card>
  );
}
