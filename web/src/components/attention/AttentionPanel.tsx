import { useCallback, useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Notice,
  Row,
  SectionHeader,
  SegmentedFilter,
  StatusBadge,
  Switch,
  Text,
} from '@lumina-w/w-ui';
import { useLanguage } from '../../contexts/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { apiRequest } from '../../lib/api';
import type { AttentionInbox, AttentionItem, AttentionReason } from '../../types/api';
import { SEVERITY, useDates } from '../platform/shared';

/** Where an item without a GitHub link is resolved inside the OS. */
const IN_APP: Record<string, string> = {
  approval: '/approvals',
  ops_alert: '/security',
  incident: '/security/incidents',
  task: '/tasks',
};

function fill(template: string, params: AttentionReason['params']) {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) return match;
    return Array.isArray(value) ? value.join(', ') : String(value);
  });
}

interface AttentionPanelProps {
  /** Only this product's items. */
  product?: number;
  /** How many items show before "Show all". */
  limit?: number;
}

export function AttentionPanel({ product, limit }: AttentionPanelProps) {
  const { locale, t } = useLanguage();
  const a = t.attention;
  const { notify } = useToast();
  const { when, day } = useDates();
  const numbers = new Intl.NumberFormat(locale);
  const [inbox, setInbox] = useState<AttentionInbox | null>(null);
  const [failed, setFailed] = useState(false);
  const [area, setArea] = useState('all');
  const [withSnoozed, setWithSnoozed] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const load = useCallback(
    (signal?: AbortSignal) => {
      const query = new URLSearchParams();
      if (product) query.set('product', String(product));
      if (withSnoozed) query.set('include_snoozed', 'true');
      const suffix = query.toString() ? `?${query}` : '';
      apiRequest<AttentionInbox>(`/api/v1/attention/${suffix}`, { signal })
        .then((body) => {
          if (!signal?.aborted) {
            setInbox(body);
            setFailed(false);
          }
        })
        .catch(() => {
          if (!signal?.aborted) setFailed(true);
        });
    },
    [product, withSnoozed],
  );

  useEffect(() => {
    const request = new AbortController();
    load(request.signal);
    return () => request.abort();
  }, [load]);

  async function snooze(item: AttentionItem, hours: number) {
    try {
      await apiRequest('/api/v1/attention/snooze/', {
        method: 'POST',
        body: JSON.stringify({ key: item.key, hours }),
      });
      notify('success', hours ? a.snoozedToast : a.restoredToast);
      load();
    } catch {
      notify('danger', a.loadError);
    }
  }

  if (failed) return <Notice tone="danger">{a.loadError}</Notice>;
  if (!inbox?.items || !inbox.by_area || !inbox.by_severity) return null;

  const areas = (Object.keys(inbox.by_area) as (keyof typeof inbox.by_area)[]).filter(
    (name) => inbox.by_area[name] > 0,
  );
  const items = inbox.items.filter((item) => area === 'all' || item.area === area);
  const shown = limit && !expanded ? items.slice(0, limit) : items;

  return (
    <Card as="section" className="grid content-start gap-(--w-space-4)">
      <div className="flex flex-wrap items-center justify-between gap-(--w-space-3)">
        <SectionHeader title={a.title} variant="heading-xs" />
        <div className="flex flex-wrap items-center gap-(--w-space-2)">
          {(['critical', 'high', 'medium', 'low'] as const)
            .filter((severity) => inbox.by_severity[severity] > 0)
            .map((severity) => (
              <StatusBadge key={severity} tone={SEVERITY[severity]}>
                {a.severities[severity]} {numbers.format(inbox.by_severity[severity])}
              </StatusBadge>
            ))}
        </div>
      </div>

      {!product && inbox.by_product.length > 1 && (
        <div className="flex flex-wrap gap-(--w-space-2)">
          {inbox.by_product.map((entry) => (
            <Badge key={entry.id ?? 'general'}>
              {entry.name || a.general} {numbers.format(entry.count)}
            </Badge>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-(--w-space-3)">
        {areas.length > 1 ? (
          <SegmentedFilter
            label={a.filter}
            value={area}
            onValueChange={setArea}
            options={[
              { value: 'all', label: a.all },
              ...areas.map((name) => ({ value: name, label: a.areas[name] ?? name })),
            ]}
          />
        ) : (
          <span />
        )}
        <Switch checked={withSnoozed} onChange={(event) => setWithSnoozed(event.target.checked)}>
          {a.showSnoozed}
        </Switch>
      </div>

      {items.length === 0 ? (
        <EmptyState title={a.empty} level={3} />
      ) : (
        <ul className="grid gap-(--w-space-2)">
          {shown.map((item) => {
            const reference = item.repository
              ? `${item.repository.split('/').pop()}${item.number ? `#${item.number}` : ''}`
              : '';
            const label = [a.kinds[item.kind] ?? item.kind, reference, item.title || a.alert]
              .filter(Boolean)
              .join(' · ');
            const href = item.url || IN_APP[item.kind];
            return (
              <li key={item.key}>
                <Row
                  label={label}
                  className="flex-wrap wrap-anywhere"
                  actions={
                    <div className="flex flex-wrap items-center gap-(--w-space-2)">
                      {href && (
                        <Button
                          href={href}
                          variant="secondary"
                          icon="arrow-square-out"
                          size="compact"
                          {...(item.url ? { target: '_blank', rel: 'noreferrer' } : {})}
                        >
                          {a.actions[item.action] ?? a.open}
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        icon="clock"
                        size="compact"
                        onClick={() => snooze(item, item.snoozed_until ? 0 : 24)}
                      >
                        {item.snoozed_until ? a.unsnooze : a.snooze}
                      </Button>
                    </div>
                  }
                >
                  <div className="flex flex-wrap items-center gap-(--w-space-2)">
                    <StatusBadge tone={SEVERITY[item.severity]}>
                      {a.severities[item.severity]}
                    </StatusBadge>
                    <Text as="span" variant="body-sm">
                      {item.reasons
                        .map((reason) => fill(a.reasons[reason.code] ?? reason.code, reason.params))
                        .join(' · ')}
                    </Text>
                  </div>
                  <Text variant="caption" tone="secondary">
                    {[
                      item.product_name || (product ? '' : a.general),
                      a.since.replace('{date}', day(item.since)),
                      item.snoozed_until
                        ? a.snoozed.replace('{date}', when(item.snoozed_until))
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </Row>
              </li>
            );
          })}
        </ul>
      )}

      {limit && items.length > limit && (
        <div>
          <Button variant="tertiary" onClick={() => setExpanded((value) => !value)}>
            {expanded ? a.showLess : a.showAll.replace('{count}', numbers.format(items.length))}
          </Button>
        </div>
      )}
    </Card>
  );
}
