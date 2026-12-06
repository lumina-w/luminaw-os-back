import { useEffect, useState } from 'react';
import { Button, Notice, type IconName, type StatusTone } from '@lumina-w/w-ui';
import { useLanguage } from '../../contexts/LanguageContext';
import { useQueuedNotice } from '../../hooks/useQueuedNotice';
import { apiRequest } from '../../lib/api';
import { useConnectivity } from '../../lib/offline';
import { apiMessage, useWorkOptions } from '../../lib/work';
import type { Repository } from '../../types/api';
import { RecordForm, type FieldSpec } from './RecordCards';

export const SEVERITY: Record<string, StatusTone> = {
  critical: 'danger',
  high: 'danger',
  medium: 'warning',
  low: 'info',
};

export function choices(map: Record<string, string>) {
  return Object.entries(map).map(([value, label]) => ({ value, label }));
}

export function useDates() {
  const { locale } = useLanguage();
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const days = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  return {
    when: (value: string) => dates.format(new Date(value)),
    day: (value: string) =>
      days.format(new Date(value.length === 10 ? `${value}T12:00:00` : value)),
  };
}

export function useProductChoices(blank: string) {
  const { products } = useWorkOptions();
  return [
    { value: '', label: blank },
    ...products.map((product) => ({ value: String(product.id), label: product.name })),
  ];
}

export function useRepositoryChoices(blank?: string) {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  useEffect(() => {
    const request = new AbortController();
    apiRequest<Repository[]>('/api/v1/hub/repositories/', { signal: request.signal })
      .then((list) => {
        if (!request.signal.aborted && Array.isArray(list)) setRepositories(list);
      })
      .catch(() => undefined);
    return () => request.abort();
  }, []);
  const options = repositories.map((repo) => ({ value: String(repo.id), label: repo.full_name }));
  return blank === undefined ? options : [{ value: '', label: blank }, ...options];
}

export interface Move {
  key: string;
  label: string;
  url: string;
  icon?: IconName;
  primary?: boolean;
  /** Ask for these fields in a dialog before posting. */
  fields?: FieldSpec[];
  /** PATCH instead of POST, for edits; `initial` fills the dialog. */
  method?: 'POST' | 'PATCH';
  initial?: Record<string, string>;
  /** A fixed body: posted as is, or sent with the dialog's fields. */
  body?: Record<string, unknown>;
}

/** Buttons for the state changes the API allows; a move with fields opens a form first. */
export function Moves({ moves, onDone }: { moves: Move[]; onDone: () => void }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<Move | null>(null);
  const queued = useQueuedNotice();

  async function run(move: Move) {
    if (move.fields) {
      setAsking(move);
      return;
    }
    setBusy(move.key);
    setError(null);
    try {
      await apiRequest(move.url, {
        method: move.method ?? 'POST',
        body: JSON.stringify(move.body ?? {}),
      });
      onDone();
    } catch (err) {
      if (queued(err)) onDone();
      else setError(apiMessage(err, t.work.actionError));
    } finally {
      setBusy(null);
    }
  }

  if (moves.length === 0) return null;
  return (
    <div className="grid gap-(--w-space-2)">
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="flex flex-wrap gap-(--w-space-2)">
        {moves.map((move) => (
          <Button
            key={move.key}
            type="button"
            size="compact"
            variant={move.primary ? 'primary' : 'secondary'}
            icon={move.icon ?? 'check'}
            loading={busy === move.key}
            loadingLabel={t.work.saving}
            onClick={() => void run(move)}
          >
            {move.label}
          </Button>
        ))}
      </div>
      {asking?.fields && (
        <RecordForm
          open
          title={asking.label}
          fields={asking.fields}
          url={asking.url}
          method={asking.method}
          initial={asking.initial}
          extra={asking.body}
          submitLabel={asking.label}
          onClose={() => setAsking(null)}
          onSaved={onDone}
        />
      )}
    </div>
  );
}

/** The answer of an agent request: queued on the server, or run here with its error. */
export interface AgentAnswer {
  task: number;
  queued: boolean;
  status?: string;
  error?: string;
}

/** A button that asks an agent for work and reports whether it ran, failed or was queued. */
export function AgentButton({
  url,
  label,
  onDone,
}: {
  url: string;
  label: string;
  onDone: () => void;
}) {
  const { t } = useLanguage();
  const { online } = useConnectivity();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'info' | 'danger'; text: string } | null>(null);

  async function ask() {
    setBusy(true);
    setMessage(null);
    try {
      const answer = await apiRequest<AgentAnswer>(url, { method: 'POST', body: '{}' });
      if (answer.queued) setMessage({ tone: 'info', text: t.phase3.queued });
      else if (answer.status !== 'done')
        setMessage({ tone: 'danger', text: answer.error || t.work.actionError });
      onDone();
    } catch (err) {
      setMessage({ tone: 'danger', text: apiMessage(err, t.work.actionError) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-(--w-space-2)">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <div>
        <Button
          type="button"
          size="compact"
          icon="cpu"
          loading={busy}
          loadingLabel={t.work.saving}
          disabled={!online}
          disabledReason={t.offline.disabledReason}
          onClick={() => void ask()}
        >
          {label}
        </Button>
      </div>
    </div>
  );
}
