import { useEffect, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Heading,
  Input,
  Notice,
  Row,
  Select,
  Stat,
  StatusBadge,
  Text,
  TextLink,
  Textarea,
  type StatusTone,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { RecordCards } from '../components/platform/RecordCards';
import {
  Moves,
  SEVERITY,
  choices,
  useDates,
  useProductChoices,
  useRepositoryChoices,
} from '../components/platform/shared';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { apiMessage } from '../lib/work';
import type {
  AccessReview,
  CredentialRecord,
  DependencyRule,
  Incident,
  IncidentEvent,
  LegalNotice,
  PersonalDataRecord,
  PolicyViolation,
  SecretRotation,
  SecurityAuditRecord,
  SecurityOverview,
  SecurityPolicy,
  Vulnerability,
} from '../types/api';
import { useFetch } from './HubPages';

const POLICY_FIELDS = [
  'critical_days',
  'high_days',
  'medium_days',
  'low_days',
  'access_review_every_days',
] as const;

/** Open vulnerabilities, deadlines, audits, policy violations, access reviews and the deadlines policy. */
export function SecurityOverviewPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const s = t.phase3.security;
  const dates = useDates();
  const owner = auth.user?.role === 'owner';
  const { data, loading, failed } = useFetch<SecurityOverview>('/api/v1/security/overview/');
  const policy = useFetch<SecurityPolicy>('/api/v1/security/policy/');
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  useEffect(() => {
    if (policy.data)
      setValues(
        Object.fromEntries(POLICY_FIELDS.map((name) => [name, String(policy.data?.[name] ?? '')])),
      );
  }, [policy.data]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await apiRequest('/api/v1/security/policy/', {
        method: 'PATCH',
        body: JSON.stringify(
          Object.fromEntries(POLICY_FIELDS.map((name) => [name, Number(values[name])])),
        ),
      });
      setMessage({ tone: 'success', text: s.policySaved });
    } catch (err) {
      setMessage({ tone: 'danger', text: apiMessage(err, t.work.saveError) });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingPage />;
  if (failed || !data || !data.open_vulnerabilities)
    return <Notice tone="danger">{t.work.loadError}</Notice>;
  const severities = ['critical', 'high', 'medium', 'low'] as const;
  return (
    <div className="grid gap-(--w-space-6)">
      <div className="grid gap-(--w-space-4) sm:grid-cols-2 lg:grid-cols-4">
        {severities.map((severity) => (
          <Stat
            key={severity}
            label={s.openSeverity.replace('{severity}', s.severities[severity])}
            value={String(data.open_vulnerabilities[severity] ?? 0)}
          />
        ))}
        <Stat label={s.overdue} value={String(data.overdue_vulnerabilities)} />
        <Stat label={s.openAudits} value={String(data.open_audits)} />
        <Stat label={s.violations} value={String(data.policy_violations)} />
        <Stat label={s.rotationsOpen} value={String(data.rotations_in_progress)} />
      </div>
      <Card as="section" className="grid gap-(--w-space-2)">
        <Row label={s.lastReview}>
          <Text variant="body-sm">
            {data.last_access_review ? dates.day(data.last_access_review) : s.never}
          </Text>
        </Row>
        <Row label={s.complianceAlerts}>
          <Text variant="body-sm">{String(data.compliance_alerts)}</Text>
        </Row>
        <Row label={s.personalData}>
          <Text variant="body-sm">{String(data.personal_data_records)}</Text>
        </Row>
      </Card>
      {policy.data && (
        <Card as="section" className="grid gap-(--w-space-3)">
          <Heading level={2} variant="heading-xs">
            {s.policy}
          </Heading>
          <Text variant="body-sm" tone="secondary">
            {s.policyHelp}
          </Text>
          {message && <Notice tone={message.tone}>{message.text}</Notice>}
          <form className="grid gap-(--w-space-3) sm:grid-cols-2 lg:grid-cols-5" onSubmit={save}>
            {POLICY_FIELDS.map((name) => (
              <Field key={name} label={s.policyFields[name]}>
                {(control) => (
                  <Input
                    {...control}
                    name={name}
                    type="number"
                    min={1}
                    disabled={!owner}
                    disabledReason={s.ownerOnly}
                    value={values[name] ?? ''}
                    onChange={(event) => setValues({ ...values, [name]: event.target.value })}
                  />
                )}
              </Field>
            ))}
            {owner && (
              <div className="flex items-end">
                <Button type="submit" icon="check" loading={saving} loadingLabel={t.work.saving}>
                  {t.common.save}
                </Button>
              </div>
            )}
          </form>
        </Card>
      )}
    </div>
  );
}

const VULN_TONES: Record<Vulnerability['status'], StatusTone> = {
  open: 'warning',
  in_progress: 'info',
  fixed: 'success',
  accepted: 'neutral',
  false_positive: 'neutral',
};

export function VulnerabilitiesPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const s = t.phase3.security;
  const dates = useDates();
  const owner = auth.user?.role === 'owner';
  const products = useProductChoices(s.noProduct);
  const repositories = useRepositoryChoices(s.noRepository);
  const resolution = [
    { name: 'resolution', label: s.resolution, kind: 'textarea' as const, required: true },
  ];
  return (
    <RecordCards<Vulnerability>
      url="/api/v1/security/vulnerabilities/"
      createUrl="/api/v1/security/vulnerabilities/"
      createLabel={s.addVulnerability}
      initial={{ severity: 'medium' }}
      fields={[
        { name: 'title', label: s.title, required: true, max: 300 },
        { name: 'severity', label: s.severity, kind: 'select', options: choices(s.severities) },
        { name: 'product', label: s.product, kind: 'select', options: products, numeric: true },
        {
          name: 'repository',
          label: s.repository,
          kind: 'select',
          options: repositories,
          numeric: true,
        },
        { name: 'url', label: s.link, kind: 'url', max: 300 },
        { name: 'detail', label: s.detail, kind: 'textarea' },
      ]}
      emptyText={s.noVulnerabilities}
      render={(item, reload) => ({
        title: item.url ? (
          <TextLink href={item.url} target="_blank" rel="noreferrer">
            {item.title}
          </TextLink>
        ) : (
          item.title
        ),
        badge: (
          <StatusBadge tone={VULN_TONES[item.status]}>{s.vulnStatus[item.status]}</StatusBadge>
        ),
        body: (
          <>
            <div className="flex flex-wrap gap-(--w-space-2)">
              <StatusBadge tone={SEVERITY[item.severity]}>
                {s.severities[item.severity]}
              </StatusBadge>
              <Badge>{s.sources[item.source]}</Badge>
              {item.repository_name && <Badge>{item.repository_name}</Badge>}
              {item.product_name && <Badge>{item.product_name}</Badge>}
            </div>
            {item.detail && <Text variant="body-sm">{item.detail}</Text>}
            <Text variant="caption" tone={item.overdue ? 'danger' : 'secondary'}>
              {[
                (item.overdue ? s.overdueOn : s.dueOn).replace('{date}', dates.day(item.due_on)),
                item.owner_name,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {item.resolution && <Text variant="body-sm">{item.resolution}</Text>}
            {owner && (item.status === 'open' || item.status === 'in_progress') && (
              <Moves
                onDone={reload}
                moves={[
                  ...(item.status === 'open'
                    ? [
                        {
                          key: 'start',
                          label: s.startFix,
                          url: `/api/v1/security/vulnerabilities/${item.id}/start/`,
                          primary: true,
                        },
                      ]
                    : []),
                  {
                    key: 'fixed',
                    label: s.markFixed,
                    url: `/api/v1/security/vulnerabilities/${item.id}/fixed/`,
                  },
                  {
                    key: 'accept',
                    label: s.acceptRisk,
                    url: `/api/v1/security/vulnerabilities/${item.id}/accept-risk/`,
                    fields: resolution,
                    icon: 'shield-check',
                  },
                  {
                    key: 'false',
                    label: s.falsePositive,
                    url: `/api/v1/security/vulnerabilities/${item.id}/false-positive/`,
                    fields: resolution,
                    icon: 'x',
                  },
                ]}
              />
            )}
          </>
        ),
      })}
    />
  );
}

export function AuditsPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const s = t.phase3.security;
  const dates = useDates();
  const owner = auth.user?.role === 'owner';
  const products = useProductChoices(s.noProduct);
  const repositories = useRepositoryChoices(s.noRepository);
  return (
    <RecordCards<SecurityAuditRecord>
      url="/api/v1/security/audits/"
      createUrl="/api/v1/security/audits/"
      createLabel={s.requestAudit}
      initial={{ kind: 'sast' }}
      fields={[
        {
          name: 'kind',
          label: s.auditKind,
          kind: 'select',
          options: choices(s.auditKinds),
          helper: s.auditHelp,
        },
        {
          name: 'repository',
          label: s.repository,
          kind: 'select',
          options: repositories,
          numeric: true,
        },
        { name: 'product', label: s.product, kind: 'select', options: products, numeric: true },
        { name: 'target_url', label: s.target, kind: 'url', max: 300 },
        { name: 'scope', label: s.scope, kind: 'textarea' },
      ]}
      emptyText={s.noAudits}
      render={(audit, reload) => ({
        title: `${s.auditKinds[audit.kind]} · ${audit.repository_name ?? audit.target_url ?? audit.product_name ?? ''}`,
        badge: (
          <StatusBadge
            tone={
              audit.status === 'completed'
                ? 'success'
                : audit.status === 'requested'
                  ? 'info'
                  : 'neutral'
            }
          >
            {s.auditStatus[audit.status]}
          </StatusBadge>
        ),
        body: (
          <>
            {audit.scope && <Text variant="body-sm">{audit.scope}</Text>}
            <Text variant="caption" tone="secondary">
              {[
                audit.requested_by_name,
                dates.when(audit.created_at),
                s.findings.replace('{count}', String(audit.findings)),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {audit.issue_url && (
              <TextLink href={audit.issue_url} target="_blank" rel="noreferrer">
                {s.issue}
              </TextLink>
            )}
            {audit.summary && <Text variant="body-sm">{audit.summary}</Text>}
            {audit.report_url && (
              <TextLink href={audit.report_url} target="_blank" rel="noreferrer">
                {s.report}
              </TextLink>
            )}
            {owner && audit.status === 'requested' && (
              <Moves
                onDone={reload}
                moves={[
                  {
                    key: 'complete',
                    label: s.completeAudit,
                    url: `/api/v1/security/audits/${audit.id}/complete/`,
                    primary: true,
                    fields: [
                      { name: 'summary', label: s.summary, kind: 'textarea', required: true },
                      { name: 'report_url', label: s.report, kind: 'url', max: 300 },
                    ],
                  },
                  {
                    key: 'cancel',
                    label: s.cancelAudit,
                    url: `/api/v1/security/audits/${audit.id}/cancel/`,
                    icon: 'x',
                  },
                ]}
              />
            )}
          </>
        ),
      })}
    />
  );
}

export function DependencyPolicyPage() {
  const { t } = useLanguage();
  const s = t.phase3.security;
  const violations = useFetch<PolicyViolation[]>('/api/v1/security/dependency-rules/violations/');
  const rows = Array.isArray(violations.data) ? violations.data : [];
  return (
    <div className="grid gap-(--w-space-8)">
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {s.violationsTitle}
        </Heading>
        {violations.loading ? (
          <LoadingPage />
        ) : rows.length === 0 ? (
          <EmptyState title={s.noViolations} />
        ) : (
          <div className="grid gap-(--w-space-4) lg:grid-cols-2">
            {rows.map((row) => (
              <Card
                key={`${row.rule}-${row.repository_id}`}
                className="grid gap-(--w-space-2) wrap-anywhere"
              >
                <Heading level={3} variant="heading-xs">
                  {`${row.repository} · ${row.package}`}
                </Heading>
                <Text variant="body-sm">
                  {row.kind === 'banned'
                    ? s.bannedRow.replace('{version}', row.version)
                    : s.minimumRow
                        .replace('{version}', row.version)
                        .replace('{minimum}', row.minimum_version)}
                </Text>
                {row.reason && (
                  <Text variant="caption" tone="secondary">
                    {row.reason}
                  </Text>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {s.rules}
        </Heading>
        <RecordCards<DependencyRule>
          url="/api/v1/security/dependency-rules/"
          createUrl="/api/v1/security/dependency-rules/"
          createLabel={s.addRule}
          onCreated={violations.reload}
          initial={{ kind: 'banned' }}
          fields={[
            { name: 'package', label: s.package, required: true, max: 214 },
            { name: 'kind', label: s.ruleKind, kind: 'select', options: choices(s.ruleKinds) },
            { name: 'minimum_version', label: s.minimumVersion, max: 60 },
            { name: 'reason', label: s.reason, max: 300 },
          ]}
          emptyText={s.noRules}
          render={(rule) => ({
            title: rule.package,
            badge: <Badge>{s.ruleKinds[rule.kind]}</Badge>,
            body: (
              <Text variant="body-sm">
                {[rule.minimum_version && `≥ ${rule.minimum_version}`, rule.reason]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            ),
          })}
        />
      </section>
    </div>
  );
}

/** Access reviews: every person, agent and integration with access, kept or revoked by the owner. */
export function AccessReviewsPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const s = t.phase3.security;
  const dates = useDates();
  const owner = auth.user?.role === 'owner';
  const { data, loading, failed, reload } = useFetch<AccessReview[]>(
    '/api/v1/security/access-reviews/',
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function call(url: string, method: 'POST' | 'PATCH', body: object = {}) {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(url, { method, body: JSON.stringify(body) });
      reload();
    } catch (err) {
      setError(apiMessage(err, t.work.actionError));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingPage />;
  if (failed || !Array.isArray(data)) return <Notice tone="danger">{t.work.loadError}</Notice>;
  const open = data.find((review) => review.status === 'open');
  const done = data.filter((review) => review.status === 'completed');
  return (
    <div className="grid gap-(--w-space-6)">
      {error && <Notice tone="danger">{error}</Notice>}
      {owner && !open && (
        <div>
          <Button
            type="button"
            icon="users"
            loading={busy}
            loadingLabel={t.work.saving}
            onClick={() => void call('/api/v1/security/access-reviews/', 'POST')}
          >
            {s.startReview}
          </Button>
        </div>
      )}
      {open && (
        <Card as="section" className="grid gap-(--w-space-3) wrap-anywhere">
          <Heading level={2} variant="heading-xs">
            {s.openReview.replace('{date}', dates.day(open.started_at))}
          </Heading>
          <Text variant="caption" tone="secondary">
            {s.pending.replace('{count}', String(open.pending))}
          </Text>
          {open.items.map((item) => (
            <div
              key={item.id}
              className="grid gap-(--w-space-1) sm:grid-cols-[1fr_12rem] sm:items-center"
            >
              <div className="grid gap-(--w-space-1)">
                <Text variant="label-md">{`${s.subjects[item.subject]}: ${item.label}`}</Text>
                <Text variant="caption" tone="secondary">
                  {[
                    item.access,
                    item.last_seen_at && s.lastSeen.replace('{date}', dates.day(item.last_seen_at)),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </div>
              <Field label={s.decision}>
                {(control) => (
                  <Select
                    {...control}
                    name={`decision-${item.id}`}
                    options={choices(s.decisions)}
                    emptyText={t.common.noOptions}
                    disabled={!owner || busy}
                    disabledReason={s.ownerOnly}
                    value={item.decision}
                    onValueChange={(next) =>
                      void call(`/api/v1/security/access-review-items/${item.id}/`, 'PATCH', {
                        decision: next,
                      })
                    }
                  />
                )}
              </Field>
            </div>
          ))}
          {owner && (
            <div>
              <Button
                type="button"
                icon="check"
                disabled={open.pending > 0}
                disabledReason={s.decideAll}
                loading={busy}
                loadingLabel={t.work.saving}
                onClick={() =>
                  void call(`/api/v1/security/access-reviews/${open.id}/complete/`, 'POST')
                }
              >
                {s.completeReview}
              </Button>
            </div>
          )}
        </Card>
      )}
      {done.length === 0 && !open ? (
        <EmptyState title={s.noReviews} />
      ) : (
        done.map((review) => {
          const revoked = review.items.filter((item) => item.decision === 'revoke');
          return (
            <Card key={review.id} as="section" className="grid gap-(--w-space-2) wrap-anywhere">
              <Heading level={2} variant="heading-xs">
                {s.completedReview.replace(
                  '{date}',
                  dates.day(review.completed_at ?? review.started_at),
                )}
              </Heading>
              <Text variant="body-sm">
                {s.reviewSummary
                  .replace('{total}', String(review.items.length))
                  .replace('{revoked}', String(revoked.length))}
              </Text>
              {revoked.length > 0 && (
                <Text variant="caption" tone="secondary">
                  {revoked.map((item) => item.label).join(', ')}
                </Text>
              )}
            </Card>
          );
        })
      )}
    </div>
  );
}

export function RotationsPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const s = t.phase3.security;
  const dates = useDates();
  const owner = auth.user?.role === 'owner';
  const credentials = useFetch<CredentialRecord[]>('/api/v1/platform/credentials/');
  return (
    <RecordCards<SecretRotation>
      url="/api/v1/security/rotations/"
      createUrl="/api/v1/security/rotations/"
      createLabel={s.startRotation}
      fields={[
        {
          name: 'credential',
          label: s.credential,
          kind: 'select',
          required: true,
          numeric: true,
          options: (Array.isArray(credentials.data) ? credentials.data : []).map((item) => ({
            value: String(item.id),
            label: item.name,
          })),
          helper: s.rotationHelp,
        },
      ]}
      emptyText={s.noRotations}
      render={(rotation, reload) => ({
        title: rotation.credential_name,
        badge: (
          <StatusBadge tone={rotation.status === 'done' ? 'success' : 'warning'}>
            {s.rotationStatus[rotation.status]}
          </StatusBadge>
        ),
        body: (
          <>
            <Text variant="caption" tone="secondary">
              {[
                s.requestedBy
                  .replace('{name}', rotation.requested_by_name ?? '')
                  .replace('{date}', dates.day(rotation.requested_at)),
                rotation.completed_at &&
                  s.rotatedBy
                    .replace('{name}', rotation.completed_by_name ?? '')
                    .replace('{date}', dates.day(rotation.completed_at)),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {rotation.note && <Text variant="body-sm">{rotation.note}</Text>}
            {owner && rotation.status === 'open' && (
              <Moves
                onDone={reload}
                moves={[
                  {
                    key: 'done',
                    label: s.completeRotation,
                    url: `/api/v1/security/rotations/${rotation.id}/complete/`,
                    primary: true,
                    fields: [
                      { name: 'note', label: s.rotationNote, max: 300, helper: s.neverSecret },
                    ],
                  },
                ]}
              />
            )}
          </>
        ),
      })}
    />
  );
}

/** The personal data inventory and the legal notices with their review dates. */
export function PrivacyPage() {
  const { t } = useLanguage();
  const s = t.phase3.security;
  const dates = useDates();
  const products = useProductChoices(s.company);
  return (
    <div className="grid gap-(--w-space-8)">
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {s.inventory}
        </Heading>
        <RecordCards<PersonalDataRecord>
          url="/api/v1/security/personal-data/"
          createUrl="/api/v1/security/personal-data/"
          createLabel={s.addRecord}
          initial={{ legal_basis: 'contract', sensitive: 'false' }}
          fields={[
            { name: 'name', label: s.recordName, required: true, max: 160 },
            { name: 'product', label: s.product, kind: 'select', options: products, numeric: true },
            { name: 'data_subjects', label: s.subjectsField, required: true, max: 200 },
            { name: 'data_fields', label: s.fields, kind: 'textarea', required: true },
            { name: 'purpose', label: s.purpose, kind: 'textarea', required: true },
            { name: 'legal_basis', label: s.basis, kind: 'select', options: choices(s.bases) },
            { name: 'retention_days', label: s.retention, kind: 'number', numeric: true },
            { name: 'storage', label: s.storage, max: 200 },
            { name: 'processors', label: s.processors, max: 300 },
            { name: 'sensitive', label: s.sensitive, kind: 'select', options: choices(s.yesNo) },
          ]}
          emptyText={s.noRecords}
          render={(record) => ({
            title: record.name,
            badge: record.sensitive ? (
              <StatusBadge tone="warning">{s.sensitiveBadge}</StatusBadge>
            ) : (
              <Badge>{s.bases[record.legal_basis]}</Badge>
            ),
            body: (
              <>
                <Text variant="caption" tone="secondary">
                  {[record.product_name ?? s.company, record.data_subjects].join(' · ')}
                </Text>
                <Row label={s.fields}>
                  <Text variant="body-sm">{record.data_fields}</Text>
                </Row>
                <Row label={s.purpose}>
                  <Text variant="body-sm">{record.purpose}</Text>
                </Row>
                <Row label={s.retention}>
                  <Text variant="body-sm">
                    {record.retention_days === null
                      ? s.noRetention
                      : s.days.replace('{days}', String(record.retention_days))}
                  </Text>
                </Row>
                {(record.storage || record.processors) && (
                  <Text variant="caption" tone="secondary">
                    {[record.storage, record.processors].filter(Boolean).join(' · ')}
                  </Text>
                )}
              </>
            ),
          })}
        />
      </section>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {s.notices}
        </Heading>
        <RecordCards<LegalNotice>
          url="/api/v1/security/legal-notices/"
          createUrl="/api/v1/security/legal-notices/"
          createLabel={s.addNotice}
          initial={{ kind: 'privacy', review_every_days: '365' }}
          fields={[
            { name: 'title', label: s.title, required: true, max: 200 },
            { name: 'kind', label: s.noticeKind, kind: 'select', options: choices(s.noticeKinds) },
            { name: 'product', label: s.product, kind: 'select', options: products, numeric: true },
            { name: 'url', label: s.link, kind: 'url', max: 300 },
            { name: 'version', label: s.version, max: 40 },
            { name: 'published_on', label: s.published, kind: 'date' },
            { name: 'reviewed_on', label: s.reviewed, kind: 'date' },
            { name: 'review_every_days', label: s.reviewEvery, kind: 'number', numeric: true },
          ]}
          emptyText={s.noNotices}
          render={(notice) => {
            const due =
              notice.review_due !== null &&
              notice.review_due <= new Date().toISOString().slice(0, 10);
            return {
              title: notice.url ? (
                <TextLink href={notice.url} target="_blank" rel="noreferrer">
                  {notice.title}
                </TextLink>
              ) : (
                notice.title
              ),
              badge: (
                <StatusBadge tone={due ? 'warning' : 'success'}>
                  {due ? s.reviewDue : s.upToDate}
                </StatusBadge>
              ),
              body: (
                <Text variant="caption" tone="secondary">
                  {[
                    s.noticeKinds[notice.kind],
                    notice.product_name ?? s.company,
                    notice.version,
                    notice.review_due &&
                      s.nextReview.replace('{date}', dates.day(notice.review_due)),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ),
            };
          }}
        />
      </section>
    </div>
  );
}

/** An incident's timeline, status and postmortem, in a dialog. */
export function IncidentTimeline({
  incident,
  onChanged,
}: {
  incident: Incident;
  onChanged: () => void;
}) {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const s = t.phase3.security;
  const p = t.platform;
  const dates = useDates();
  const owner = auth.user?.role === 'owner';
  const [open, setOpen] = useState(false);
  const events = useFetch<IncidentEvent[]>(
    open ? `/api/v1/platform/incidents/${incident.id}/timeline/` : null,
  );
  const [note, setNote] = useState('');
  const [kind, setKind] = useState<'note' | 'action'>('note');
  const [postmortem, setPostmortem] = useState({
    status: incident.status,
    impact: incident.impact,
    root_cause: incident.root_cause,
    follow_up: incident.follow_up,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(url: string, method: 'POST' | 'PATCH', body: object, after: () => void) {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(url, { method, body: JSON.stringify(body) });
      after();
      events.reload();
    } catch (err) {
      setError(apiMessage(err, t.work.saveError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div>
        <Button
          type="button"
          size="compact"
          variant="secondary"
          icon="clock"
          onClick={() => setOpen(true)}
        >
          {s.timeline}
        </Button>
      </div>
      <Dialog
        className="m-auto"
        open={open}
        title={
          <Text as="span" variant="heading-sm">
            {incident.title}
          </Text>
        }
        onClose={() => setOpen(false)}
      >
        <div className="mt-(--w-space-4) grid gap-(--w-space-4) wrap-anywhere">
          {error && <Notice tone="danger">{error}</Notice>}
          {events.loading ? (
            <LoadingPage />
          ) : (
            <div className="grid gap-(--w-space-2)">
              {(Array.isArray(events.data) ? events.data : []).map((event) => (
                <div key={event.id} className="grid gap-(--w-space-1)">
                  <Text variant="caption" tone="secondary">
                    {[dates.when(event.at), s.eventKinds[event.kind], event.author_name]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  <Text variant="body-sm">{event.text}</Text>
                </div>
              ))}
            </div>
          )}
          {owner && (
            <form
              className="grid gap-(--w-space-3)"
              onSubmit={(event) => {
                event.preventDefault();
                if (note.trim())
                  void send(
                    `/api/v1/platform/incidents/${incident.id}/timeline/`,
                    'POST',
                    { kind, text: note },
                    () => setNote(''),
                  );
              }}
            >
              <Field label={s.eventKind}>
                {(control) => (
                  <Select
                    {...control}
                    name="event-kind"
                    options={[
                      { value: 'note', label: s.eventKinds.note },
                      { value: 'action', label: s.eventKinds.action },
                    ]}
                    emptyText={t.common.noOptions}
                    value={kind}
                    onValueChange={(next) => setKind(next as 'note' | 'action')}
                  />
                )}
              </Field>
              <Field label={s.entry}>
                {(control) => (
                  <Textarea
                    {...control}
                    name="event-text"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                  />
                )}
              </Field>
              <div>
                <Button
                  type="submit"
                  size="compact"
                  icon="plus"
                  disabled={!note.trim()}
                  disabledReason={t.common.completeFields}
                  loading={busy}
                  loadingLabel={t.work.saving}
                >
                  {s.addEntry}
                </Button>
              </div>
            </form>
          )}
          {owner && (
            <form
              className="grid gap-(--w-space-3)"
              onSubmit={(event) => {
                event.preventDefault();
                void send(
                  `/api/v1/platform/incidents/${incident.id}/`,
                  'PATCH',
                  postmortem,
                  onChanged,
                );
              }}
            >
              <Heading level={3} variant="heading-xs">
                {s.postmortem}
              </Heading>
              <Field label={p.status}>
                {(control) => (
                  <Select
                    {...control}
                    name="incident-status"
                    options={choices(p.incidentStatuses)}
                    emptyText={t.common.noOptions}
                    value={postmortem.status}
                    onValueChange={(next) =>
                      setPostmortem({ ...postmortem, status: next as Incident['status'] })
                    }
                  />
                )}
              </Field>
              {(['impact', 'root_cause', 'follow_up'] as const).map((name) => (
                <Field key={name} label={s.postmortemFields[name]}>
                  {(control) => (
                    <Textarea
                      {...control}
                      name={name}
                      value={postmortem[name]}
                      onChange={(event) =>
                        setPostmortem({ ...postmortem, [name]: event.target.value })
                      }
                    />
                  )}
                </Field>
              ))}
              <div>
                <Button
                  type="submit"
                  size="compact"
                  icon="check"
                  loading={busy}
                  loadingLabel={t.work.saving}
                >
                  {t.common.save}
                </Button>
              </div>
            </form>
          )}
        </div>
      </Dialog>
    </>
  );
}
