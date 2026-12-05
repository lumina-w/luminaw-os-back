import { useState } from 'react';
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
  Stat,
  StatusBadge,
  Text,
  TextLink,
  type StatusTone,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { RecordCards, type FieldSpec } from '../components/platform/RecordCards';
import {
  AgentButton,
  Moves,
  choices,
  useDates,
  useProductChoices,
  type Move,
} from '../components/platform/shared';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import type {
  Campaign,
  ChannelMetricRecord,
  ContentItem,
  KeywordRecord,
  MarketingAttribution,
  MarketingOverview,
  SocialAccount,
} from '../types/api';
import { useFetch } from './HubPages';

const CONTENT_TONES: Record<ContentItem['status'], StatusTone> = {
  idea: 'neutral',
  draft: 'info',
  in_review: 'warning',
  approved: 'success',
  published: 'success',
  failed: 'danger',
  rejected: 'danger',
};

const CAMPAIGN_TONES: Record<Campaign['status'], StatusTone> = {
  planned: 'info',
  active: 'success',
  paused: 'warning',
  finished: 'neutral',
};

function useMoney() {
  const { locale } = useLanguage();
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  return (value: string | null) => (value === null ? null : `${number.format(Number(value))} COP`);
}

/** A server instant as the value of a datetime-local input, in the viewer's time zone. */
function localInput(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function useList<T>(url: string) {
  const { data } = useFetch<T[]>(url);
  return Array.isArray(data) ? data : [];
}

/** Pieces to approve and due, and what each campaign and channel produced in the period. */
export function MarketingOverviewPage() {
  const { t } = useLanguage();
  const m = t.phase5.marketing;
  const money = useMoney();
  const [period, setPeriod] = useState({ start: '', end: '' });
  const [applied, setApplied] = useState('');
  const overview = useFetch<MarketingOverview>('/api/v1/marketing/overview/');
  const attribution = useFetch<MarketingAttribution>(`/api/v1/marketing/attribution/${applied}`);

  if (overview.loading) return <LoadingPage />;
  if (overview.failed || !overview.data) return <Notice tone="danger">{t.work.loadError}</Notice>;
  const o = overview.data;
  const data = attribution.data;
  const none = m.notApplicable;

  return (
    <div className="grid gap-(--w-space-6)">
      <div className="grid gap-(--w-space-4) sm:grid-cols-2 lg:grid-cols-5">
        <Stat label={m.waitingApproval} value={String(o.waiting_approval)} />
        <Stat label={m.due7d} value={String(o.due_7d)} />
        <Stat label={m.published30d} value={String(o.published_30d)} />
        <Stat label={m.failed} value={String(o.failed)} />
        <Stat label={m.activeCampaigns} value={String(o.active_campaigns)} />
      </div>
      <Notice tone="info">{o.agent_publishes_alone ? m.autonomyOn : m.autonomyOff}</Notice>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {m.attribution}
        </Heading>
        <form
          className="flex flex-wrap items-end gap-(--w-space-3)"
          onSubmit={(event) => {
            event.preventDefault();
            const query = new URLSearchParams(
              Object.entries(period).filter(([, value]) => value),
            ).toString();
            setApplied(query ? `?${query}` : '');
          }}
        >
          {(['start', 'end'] as const).map((name) => (
            <Field key={name} label={t.phase5[name]}>
              {(control) => (
                <Input
                  {...control}
                  type="date"
                  name={name}
                  value={period[name]}
                  onChange={(event) => setPeriod({ ...period, [name]: event.target.value })}
                />
              )}
            </Field>
          ))}
          <Button type="submit" variant="secondary" icon="check">
            {t.phase5.apply}
          </Button>
        </form>
        {attribution.failed ? (
          <Notice tone="danger">{t.work.loadError}</Notice>
        ) : !data ? (
          <LoadingPage />
        ) : (
          <>
            <Heading level={3} variant="heading-xs">
              {m.campaigns}
            </Heading>
            {data.campaigns.length === 0 ? (
              <EmptyState title={m.noAttribution} />
            ) : (
              <div className="grid gap-(--w-space-4) lg:grid-cols-2">
                {data.campaigns.map((row) => (
                  <Card key={row.id} as="section" className="grid gap-(--w-space-2) wrap-anywhere">
                    <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
                      <Heading level={4} variant="heading-xs">
                        {row.name}
                      </Heading>
                      <StatusBadge tone={CAMPAIGN_TONES[row.status]}>
                        {m.campaignStatus[row.status]}
                      </StatusBadge>
                    </div>
                    <Row label={m.spend}>
                      <Text variant="body-sm">{money(row.spend_cop)}</Text>
                    </Row>
                    <Row label={m.leads}>
                      <Text variant="body-sm">{String(row.leads)}</Text>
                    </Row>
                    <Row label={m.signups}>
                      <Text variant="body-sm">{`${row.signups} / ${row.paying_accounts}`}</Text>
                    </Row>
                    <Row label={m.won}>
                      <Text variant="body-sm">{`${row.won} · ${money(row.won_value_cop)}`}</Text>
                    </Row>
                    <Row label={m.costPerLead}>
                      <Text variant="body-sm">{money(row.cost_per_lead_cop) ?? none}</Text>
                    </Row>
                    <Row label={m.costPerPaying}>
                      <Text variant="body-sm">
                        {money(row.cost_per_paying_account_cop) ?? none}
                      </Text>
                    </Row>
                    <Row label={m.returnOnSpend}>
                      <Text variant="body-sm">
                        {row.return_on_spend ? `${row.return_on_spend}x` : none}
                      </Text>
                    </Row>
                  </Card>
                ))}
              </div>
            )}
            <div className="grid gap-(--w-space-4) lg:grid-cols-2">
              <Card as="section" className="grid gap-(--w-space-2)">
                <Heading level={3} variant="heading-xs">
                  {m.byChannel}
                </Heading>
                {data.channels.length === 0 ? (
                  <Text variant="body-sm" tone="secondary">
                    {m.noMetrics}
                  </Text>
                ) : (
                  data.channels.map((row) => (
                    <Row key={row.channel} label={m.channels[row.channel]}>
                      <Text variant="body-sm">
                        {`${row.leads} ${m.leads.toLowerCase()} · ${money(row.spend_cop)} · ${
                          row.click_rate ? `${row.click_rate}%` : none
                        }`}
                      </Text>
                    </Row>
                  ))
                )}
              </Card>
              <Card as="section" className="grid gap-(--w-space-2)">
                <Heading level={3} variant="heading-xs">
                  {m.bySource}
                </Heading>
                {data.signups_by_source.length === 0 ? (
                  <Text variant="body-sm" tone="secondary">
                    {m.noAttribution}
                  </Text>
                ) : (
                  data.signups_by_source.map((row) => (
                    <Row key={row.source} label={row.source}>
                      <Text variant="body-sm">{String(row.signups)}</Text>
                    </Row>
                  ))
                )}
              </Card>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export function CampaignsPage() {
  const { t } = useLanguage();
  const m = t.phase5.marketing;
  const dates = useDates();
  const products = useProductChoices(t.phase5.company);
  return (
    <RecordCards<Campaign>
      url="/api/v1/marketing/campaigns/"
      createUrl="/api/v1/marketing/campaigns/"
      createLabel={m.addCampaign}
      canCreate
      initial={{ status: 'planned', currency: 'COP' }}
      fields={[
        { name: 'name', label: m.name, required: true, max: 160 },
        {
          name: 'product',
          label: t.phase5.product,
          kind: 'select',
          options: products,
          numeric: true,
        },
        { name: 'objective', label: m.objective, kind: 'textarea', required: true },
        { name: 'channels', label: m.campaignChannels, helper: m.channelsHelp },
        { name: 'status', label: m.status, kind: 'select', options: choices(m.campaignStatus) },
        { name: 'starts_on', label: m.startsOn, kind: 'date', required: true },
        { name: 'ends_on', label: m.endsOn, kind: 'date' },
        { name: 'budget', label: m.budget, kind: 'number' },
        { name: 'currency', label: m.currency, max: 3 },
        { name: 'utm_campaign', label: m.utm, helper: m.utmHelp, max: 80 },
      ]}
      emptyText={m.noCampaigns}
      render={(campaign, reload) => ({
        title: campaign.name,
        badge: (
          <StatusBadge tone={CAMPAIGN_TONES[campaign.status]}>
            {m.campaignStatus[campaign.status]}
          </StatusBadge>
        ),
        body: (
          <>
            <Text variant="body-sm">{campaign.objective}</Text>
            <div className="flex flex-wrap gap-(--w-space-2)">
              {campaign.channels.map((channel) => (
                <Badge key={channel}>{m.channels[channel]}</Badge>
              ))}
              {campaign.utm_campaign && <Badge>{`utm: ${campaign.utm_campaign}`}</Badge>}
            </div>
            <Text variant="caption" tone="secondary">
              {[
                campaign.product_name ?? t.phase5.company,
                `${dates.day(campaign.starts_on)}${campaign.ends_on ? ` - ${dates.day(campaign.ends_on)}` : ''}`,
                campaign.budget && `${m.budget}: ${campaign.budget} ${campaign.currency}`,
                m.pieces.replace('{count}', String(campaign.content_count)),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <AgentButton
              url={`/api/v1/marketing/campaigns/${campaign.id}/plan/`}
              label={m.plan}
              onDone={reload}
            />
          </>
        ),
      })}
    />
  );
}

/** The editorial calendar, or only what waits for approval. */
export function ContentCalendarPage({ review = false }: { review?: boolean }) {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const m = t.phase5.marketing;
  const dates = useDates();
  const owner = auth.user?.role === 'owner';
  const products = useProductChoices(t.phase5.company);
  const campaigns = useList<Campaign>('/api/v1/marketing/campaigns/');
  const accounts = useList<SocialAccount>('/api/v1/marketing/accounts/');
  const editable: ContentItem['status'][] = ['idea', 'draft', 'rejected', 'failed'];

  const fields: FieldSpec[] = [
    {
      name: 'campaign',
      label: m.campaign,
      kind: 'select',
      numeric: true,
      options: [
        { value: '', label: m.noCampaign },
        ...campaigns.map((item) => ({ value: String(item.id), label: item.name })),
      ],
    },
    { name: 'product', label: t.phase5.product, kind: 'select', options: products, numeric: true },
    {
      name: 'channel',
      label: m.channel,
      kind: 'select',
      options: choices(m.channels),
      required: true,
    },
    { name: 'kind', label: m.kind, kind: 'select', options: choices(m.kinds) },
    {
      name: 'social_account',
      label: m.account,
      kind: 'select',
      numeric: true,
      options: [
        { value: '', label: m.noAccount },
        ...accounts.map((item) => ({
          value: String(item.id),
          label: `${m.channels[item.channel]} ${item.handle}`,
        })),
      ],
    },
    { name: 'title', label: m.title, required: true, max: 200 },
    { name: 'brief', label: m.brief, kind: 'textarea', helper: m.briefHelp },
    { name: 'body', label: m.body, kind: 'textarea' },
    { name: 'keyword', label: m.keyword, max: 120 },
    { name: 'language', label: m.language, kind: 'select', options: choices(m.languages) },
    { name: 'scheduled_for', label: m.scheduledFor, kind: 'datetime-local' },
  ];

  function moves(item: ContentItem): Move[] {
    const base = `/api/v1/marketing/content/${item.id}`;
    const list: Move[] = [];
    if (editable.includes(item.status)) {
      list.push({
        key: 'edit',
        label: t.phase5.edit,
        url: `${base}/`,
        icon: 'pencil-simple',
        method: 'PATCH',
        fields: fields.filter((field) => !['campaign', 'product'].includes(field.name)),
        initial: {
          channel: item.channel,
          kind: item.kind,
          social_account: item.social_account ? String(item.social_account) : '',
          title: item.title,
          brief: item.brief,
          body: item.body,
          keyword: item.keyword,
          language: item.language,
          scheduled_for: item.scheduled_for ? localInput(item.scheduled_for) : '',
        },
      });
      if (item.body.trim())
        list.push({ key: 'submit', label: m.submit, url: `${base}/submit/`, primary: true });
    }
    if (owner && item.status === 'in_review') {
      list.push({ key: 'approve', label: m.approve, url: `${base}/approve/`, primary: true });
      list.push({
        key: 'reject',
        label: m.reject,
        url: `${base}/reject/`,
        icon: 'x',
        fields: [{ name: 'note', label: m.rejectNote, kind: 'textarea', required: true, max: 300 }],
      });
    }
    if (owner && (item.status === 'approved' || item.status === 'failed'))
      list.push({
        key: 'now',
        label: m.publishNow,
        url: `${base}/publish-now/`,
        icon: 'arrow-right',
      });
    if (item.status === 'approved' || item.status === 'failed')
      list.push({
        key: 'published',
        label: m.markPublished,
        url: `${base}/mark-published/`,
        icon: 'link',
        fields: [{ name: 'url', label: m.url, kind: 'url', max: 400 }],
      });
    return list;
  }

  return (
    <RecordCards<ContentItem>
      url={review ? '/api/v1/marketing/content/?status=in_review' : '/api/v1/marketing/content/'}
      createUrl={review ? undefined : '/api/v1/marketing/content/'}
      createLabel={m.addContent}
      canCreate
      initial={{ channel: 'linkedin', kind: 'post', language: 'es' }}
      fields={fields}
      emptyText={review ? m.noReview : m.noContent}
      render={(item, reload) => ({
        title: item.title,
        badge: (
          <StatusBadge tone={CONTENT_TONES[item.status]}>
            {m.contentStatus[item.status]}
          </StatusBadge>
        ),
        body: (
          <>
            <div className="flex flex-wrap gap-(--w-space-2)">
              <Badge>{m.channels[item.channel]}</Badge>
              <Badge>{m.kinds[item.kind]}</Badge>
              {item.campaign_name && <Badge>{item.campaign_name}</Badge>}
              {item.drafted_by_agent && <Badge>{m.byAgent}</Badge>}
            </div>
            <Text variant="caption" tone="secondary">
              {[
                item.scheduled_for ? dates.when(item.scheduled_for) : m.noDate,
                item.social_account_label,
                item.approved_by_name && m.approvedBy.replace('{name}', item.approved_by_name),
                item.published_at && m.publishedOn.replace('{date}', dates.when(item.published_at)),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {item.brief && !item.body && <Text variant="body-sm">{item.brief}</Text>}
            {item.body && (
              <Text variant="body-sm" className="whitespace-pre-wrap">
                {item.body}
              </Text>
            )}
            {item.review_note && <Notice tone="warning">{item.review_note}</Notice>}
            {item.publish_error && <Notice tone="danger">{item.publish_error}</Notice>}
            {item.publish_task && item.status === 'approved' && (
              <Text variant="caption" tone="secondary">
                {m.waitingPerson}
              </Text>
            )}
            {item.published_url && (
              <TextLink href={item.published_url} target="_blank" rel="noreferrer">
                {m.url}
              </TextLink>
            )}
            {['idea', 'draft', 'rejected'].includes(item.status) && (
              <AgentButton
                url={`/api/v1/marketing/content/${item.id}/draft/`}
                label={m.write}
                onDone={reload}
              />
            )}
            <Moves onDone={reload} moves={moves(item)} />
          </>
        ),
      })}
    />
  );
}

export function SocialAccountsPage() {
  const { t } = useLanguage();
  const m = t.phase5.marketing;
  const products = useProductChoices(t.phase5.company);
  const social = ['linkedin', 'instagram', 'facebook', 'x', 'tiktok', 'youtube'] as const;
  return (
    <RecordCards<SocialAccount>
      url="/api/v1/marketing/accounts/"
      createUrl="/api/v1/marketing/accounts/"
      createLabel={m.addAccount}
      initial={{ channel: 'linkedin', publisher: 'manual' }}
      fields={[
        {
          name: 'channel',
          label: m.channel,
          kind: 'select',
          options: social.map((value) => ({ value, label: m.channels[value] })),
        },
        { name: 'handle', label: m.handle, required: true, max: 120 },
        {
          name: 'product',
          label: t.phase5.product,
          kind: 'select',
          options: products,
          numeric: true,
        },
        { name: 'profile_url', label: m.profileUrl, kind: 'url', max: 300 },
        { name: 'publisher', label: m.publisher, kind: 'select', options: choices(m.publishers) },
        { name: 'webhook_url', label: m.webhookUrl, kind: 'url', helper: m.webhookHelp, max: 300 },
      ]}
      emptyText={m.noAccounts}
      render={(account) => ({
        title: account.profile_url ? (
          <TextLink href={account.profile_url} target="_blank" rel="noreferrer">
            {`${m.channels[account.channel]} ${account.handle}`}
          </TextLink>
        ) : (
          `${m.channels[account.channel]} ${account.handle}`
        ),
        badge: account.active ? (
          <Badge>{m.publishers[account.publisher]}</Badge>
        ) : (
          <StatusBadge tone="neutral">{m.inactive}</StatusBadge>
        ),
        body: (
          <Text variant="caption" tone="secondary">
            {account.product_name ?? t.phase5.company}
          </Text>
        ),
      })}
    />
  );
}

export function ChannelMetricsPage() {
  const { t } = useLanguage();
  const m = t.phase5.marketing;
  const dates = useDates();
  const money = useMoney();
  const campaigns = useList<Campaign>('/api/v1/marketing/campaigns/');
  return (
    <RecordCards<ChannelMetricRecord>
      url="/api/v1/marketing/metrics/"
      createUrl="/api/v1/marketing/metrics/"
      createLabel={m.addMetric}
      canCreate
      initial={{ channel: 'linkedin', currency: 'COP' }}
      fields={[
        { name: 'date', label: m.date, kind: 'date', required: true },
        { name: 'channel', label: m.channel, kind: 'select', options: choices(m.channels) },
        {
          name: 'campaign',
          label: m.campaign,
          kind: 'select',
          numeric: true,
          options: [
            { value: '', label: m.noCampaign },
            ...campaigns.map((item) => ({ value: String(item.id), label: item.name })),
          ],
        },
        { name: 'impressions', label: m.impressions, kind: 'number', numeric: true },
        { name: 'clicks', label: m.clicks, kind: 'number', numeric: true },
        { name: 'leads', label: m.leads, kind: 'number', numeric: true },
        { name: 'conversions', label: m.conversions, kind: 'number', numeric: true },
        { name: 'spend', label: m.spend, kind: 'number' },
        { name: 'currency', label: m.currency, max: 3 },
      ]}
      emptyText={m.noMetrics}
      render={(row) => ({
        title: `${m.channels[row.channel]} · ${dates.day(row.date)}`,
        badge: row.campaign_name ? <Badge>{row.campaign_name}</Badge> : undefined,
        body: (
          <>
            <Text variant="body-sm">
              {m.figures
                .replace('{impressions}', String(row.impressions))
                .replace('{clicks}', String(row.clicks))
                .replace('{leads}', String(row.leads))
                .replace('{conversions}', String(row.conversions))}
            </Text>
            <Text variant="caption" tone="secondary">
              {row.currency === 'COP' ? money(row.spend) : `${row.spend} ${row.currency}`}
            </Text>
          </>
        ),
      })}
    />
  );
}

export function KeywordsPage() {
  const { t } = useLanguage();
  const m = t.phase5.marketing;
  const dates = useDates();
  const products = useProductChoices(t.phase5.company);
  return (
    <RecordCards<KeywordRecord>
      url="/api/v1/marketing/keywords/"
      createUrl="/api/v1/marketing/keywords/"
      createLabel={m.addKeyword}
      canCreate
      initial={{ language: 'es' }}
      fields={[
        { name: 'keyword', label: m.keyword, required: true, max: 160 },
        {
          name: 'product',
          label: t.phase5.product,
          kind: 'select',
          options: products,
          numeric: true,
        },
        { name: 'language', label: m.language, kind: 'select', options: choices(m.languages) },
        { name: 'target_url', label: m.targetUrl, kind: 'url', max: 400 },
        { name: 'monthly_searches', label: m.monthlySearches, kind: 'number', numeric: true },
      ]}
      emptyText={m.noKeywords}
      render={(keyword, reload) => ({
        title: keyword.keyword,
        badge: <Badge>{keyword.position === null ? m.notRanked : `#${keyword.position}`}</Badge>,
        body: (
          <>
            <Text variant="caption" tone="secondary">
              {[
                keyword.product_name ?? t.phase5.company,
                m.languages[keyword.language],
                keyword.monthly_searches !== null &&
                  `${m.monthlySearches}: ${keyword.monthly_searches}`,
                keyword.change !== null &&
                  keyword.change !== 0 &&
                  (keyword.change > 0 ? m.gained : m.lost).replace(
                    '{count}',
                    String(Math.abs(keyword.change)),
                  ),
                keyword.checked_on && m.checkedOn.replace('{date}', dates.day(keyword.checked_on)),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {keyword.target_url && (
              <TextLink href={keyword.target_url} target="_blank" rel="noreferrer">
                {keyword.target_url}
              </TextLink>
            )}
            <Moves
              onDone={reload}
              moves={[
                {
                  key: 'position',
                  label: m.recordPosition,
                  url: `/api/v1/marketing/keywords/${keyword.id}/position/`,
                  icon: 'pencil-simple',
                  fields: [
                    {
                      name: 'position',
                      label: m.position,
                      kind: 'number',
                      numeric: true,
                      helper: m.positionHelp,
                    },
                  ],
                },
              ]}
            />
          </>
        ),
      })}
    />
  );
}
