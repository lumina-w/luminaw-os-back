import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Disclosure,
  EmptyState,
  Heading,
  Notice,
  Row,
  StatusBadge,
  Text,
  TextLink,
  type StatusTone,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { RecordCards } from '../components/platform/RecordCards';
import {
  AgentButton,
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
  ArchitectureProposal,
  DeploymentRecord,
  EngineeringHistoryRow,
  ReleaseRecord,
  StandardsResult,
  StandardsRule,
  TechDebtItem,
} from '../types/api';
import { CI_TONES, useFetch } from './HubPages';

export const DEPLOY_TONES: Record<string, StatusTone> = {
  success: 'success',
  failure: 'danger',
  error: 'danger',
  in_progress: 'info',
  queued: 'info',
  inactive: 'neutral',
  unknown: 'neutral',
};

/** Per repository: latest release, last deployment per environment, test trend, standards and open debt. */
export function EngineeringHistoryPage() {
  const { t } = useLanguage();
  const e = t.phase3.engineering;
  const dates = useDates();
  const { data, loading, failed } = useFetch<EngineeringHistoryRow[]>(
    '/api/v1/engineering/history/',
  );
  if (loading) return <LoadingPage />;
  if (failed || !Array.isArray(data)) return <Notice tone="danger">{t.work.loadError}</Notice>;
  if (data.length === 0) return <EmptyState title={e.noRepositories} />;
  return (
    <div className="grid gap-(--w-space-4) lg:grid-cols-2">
      {data.map((row) => {
        const last = row.tests.at(-1);
        return (
          <Card key={row.id} as="section" className="grid gap-(--w-space-2) wrap-anywhere">
            <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
              <Heading level={2} variant="heading-xs">
                <TextLink href={row.url} target="_blank" rel="noreferrer">
                  {row.repository}
                </TextLink>
              </Heading>
              <StatusBadge tone={CI_TONES[row.ci_status]}>{e.ci[row.ci_status]}</StatusBadge>
            </div>
            {row.product && <Badge>{row.product}</Badge>}
            <Row label={e.latestRelease}>
              <Text variant="body-sm">
                {row.latest_release
                  ? `${row.latest_release.tag} · ${dates.day(row.latest_release.at)}`
                  : e.none}
              </Text>
            </Row>
            {Object.entries(row.environments).map(([environment, deploy]) => (
              <Row key={environment} label={environment}>
                <div className="flex flex-wrap items-center gap-(--w-space-2)">
                  <StatusBadge tone={DEPLOY_TONES[deploy.status] ?? 'neutral'}>
                    {e.deployStatus[deploy.status as DeploymentRecord['status']] ?? deploy.status}
                  </StatusBadge>
                  <Text variant="caption" tone="secondary">
                    {`${deploy.ref} · ${dates.when(deploy.at)}`}
                  </Text>
                </div>
              </Row>
            ))}
            <Row label={e.tests}>
              <Text variant="body-sm">
                {last
                  ? e.testRow
                      .replace('{passed}', String(last.passed))
                      .replace('{failed}', String(last.failed))
                  : e.none}
              </Text>
            </Row>
            {last && last.failing.length > 0 && (
              <Text variant="caption" tone="secondary">
                {e.failing.replace('{checks}', last.failing.join(', '))}
              </Text>
            )}
            {row.tests.length > 1 && (
              <Text variant="caption" tone="secondary">
                {e.trend.replace(
                  '{days}',
                  row.tests.map((day) => (day.failed > 0 ? '✕' : '✓')).join(' '),
                )}
              </Text>
            )}
            <Row label={e.standards}>
              <Text variant="body-sm">
                {e.standardsRow
                  .replace('{passed}', String(row.standards.passed))
                  .replace('{failed}', String(row.standards.failed))}
              </Text>
            </Row>
            <Row label={e.openDebt}>
              <Text variant="body-sm">{String(row.open_debt)}</Text>
            </Row>
          </Card>
        );
      })}
    </div>
  );
}

export function ReleasesPage() {
  const { t } = useLanguage();
  const e = t.phase3.engineering;
  const dates = useDates();
  return (
    <RecordCards<ReleaseRecord>
      url="/api/v1/engineering/releases/"
      emptyText={e.noReleases}
      render={(release) => ({
        title: (
          <TextLink href={release.url} target="_blank" rel="noreferrer">
            {`${release.repository_name} ${release.tag}`}
          </TextLink>
        ),
        badge: release.prerelease ? <Badge>{e.prerelease}</Badge> : undefined,
        body: (
          <>
            <Text variant="caption" tone="secondary">
              {dates.when(release.published_at)}
            </Text>
            {release.notes && (
              <Text variant="body-sm" className="whitespace-pre-wrap">
                {release.notes.slice(0, 600)}
              </Text>
            )}
          </>
        ),
      })}
    />
  );
}

export function DeploymentsPage() {
  const { t } = useLanguage();
  const e = t.phase3.engineering;
  const dates = useDates();
  return (
    <RecordCards<DeploymentRecord>
      url="/api/v1/engineering/deployments/"
      emptyText={e.noDeployments}
      render={(deploy) => ({
        title: `${deploy.repository_name} → ${deploy.environment}`,
        badge: (
          <StatusBadge tone={DEPLOY_TONES[deploy.status]}>
            {e.deployStatus[deploy.status]}
          </StatusBadge>
        ),
        body: (
          <>
            <Text variant="body-sm">{`${deploy.ref} ${deploy.sha.slice(0, 7)}`}</Text>
            <Text variant="caption" tone="secondary">
              {[deploy.creator, dates.when(deploy.created_at)].filter(Boolean).join(' · ')}
            </Text>
            {deploy.url && (
              <TextLink href={deploy.url} target="_blank" rel="noreferrer">
                {deploy.url}
              </TextLink>
            )}
          </>
        ),
      })}
    />
  );
}

const DEBT_TONES: Record<TechDebtItem['status'], StatusTone> = {
  open: 'warning',
  planned: 'info',
  resolved: 'success',
  wont_fix: 'neutral',
};

export function TechDebtPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const e = t.phase3.engineering;
  const owner = auth.user?.role === 'owner';
  const products = useProductChoices(e.noProduct);
  const repositories = useRepositoryChoices(e.noRepository);
  return (
    <RecordCards<TechDebtItem>
      url="/api/v1/engineering/debt/"
      createUrl="/api/v1/engineering/debt/"
      createLabel={e.addDebt}
      initial={{ impact: 'medium', effort: 'm' }}
      fields={[
        { name: 'title', label: e.title, required: true, max: 200 },
        { name: 'description', label: e.description, kind: 'textarea' },
        { name: 'impact', label: e.impact, kind: 'select', options: choices(e.impacts) },
        { name: 'effort', label: e.effort, kind: 'select', options: choices(e.efforts) },
        { name: 'product', label: e.product, kind: 'select', options: products, numeric: true },
        {
          name: 'repository',
          label: e.repository,
          kind: 'select',
          options: repositories,
          numeric: true,
        },
      ]}
      emptyText={e.noDebt}
      render={(item, reload) => ({
        title: item.title,
        badge: (
          <StatusBadge tone={DEBT_TONES[item.status]}>{e.debtStatus[item.status]}</StatusBadge>
        ),
        body: (
          <>
            <div className="flex flex-wrap gap-(--w-space-2)">
              <StatusBadge tone={SEVERITY[item.impact]}>{e.impacts[item.impact]}</StatusBadge>
              <Badge>{e.efforts[item.effort]}</Badge>
              {item.repository_name && <Badge>{item.repository_name}</Badge>}
              {item.product_name && <Badge>{item.product_name}</Badge>}
            </div>
            {item.description && <Text variant="body-sm">{item.description}</Text>}
            {item.task && (
              <Text variant="caption" tone="secondary">
                {e.task.replace('{id}', String(item.task))}
              </Text>
            )}
            {owner && (
              <Moves
                onDone={reload}
                moves={[
                  ...(item.status === 'open'
                    ? [
                        {
                          key: 'plan',
                          label: e.plan,
                          url: `/api/v1/engineering/debt/${item.id}/plan/`,
                          primary: true,
                        },
                      ]
                    : []),
                  ...(item.status === 'open' || item.status === 'planned'
                    ? [
                        {
                          key: 'resolve',
                          label: e.resolve,
                          url: `/api/v1/engineering/debt/${item.id}/resolve/`,
                        },
                        {
                          key: 'wont',
                          label: e.wontFix,
                          url: `/api/v1/engineering/debt/${item.id}/wont-fix/`,
                          icon: 'x' as const,
                        },
                      ]
                    : []),
                ]}
              />
            )}
          </>
        ),
      })}
    />
  );
}

/** dev-standards rules and their result per repository, with a check on demand. */
export function StandardsPage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const e = t.phase3.engineering;
  const dates = useDates();
  const owner = auth.user?.role === 'owner';
  const [revision, setRevision] = useState(0);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  async function check() {
    setChecking(true);
    setMessage(null);
    try {
      const answer = await apiRequest<{ checked: number }>(
        '/api/v1/engineering/standards-rules/check/',
        { method: 'POST', body: '{}' },
      );
      setMessage({ tone: 'success', text: e.checked.replace('{count}', String(answer.checked)) });
      setRevision((previous) => previous + 1);
    } catch (err) {
      setMessage({ tone: 'danger', text: apiMessage(err, t.work.actionError) });
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="grid gap-(--w-space-8)">
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {e.rules}
        </Heading>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <RecordCards<StandardsRule>
          url="/api/v1/engineering/standards-rules/"
          createUrl="/api/v1/engineering/standards-rules/"
          createLabel={e.addRule}
          revision={revision}
          initial={{ kind: 'file' }}
          toolbar={
            owner ? (
              <Button
                type="button"
                variant="secondary"
                icon="check"
                loading={checking}
                loadingLabel={t.work.saving}
                onClick={() => void check()}
              >
                {e.checkNow}
              </Button>
            ) : undefined
          }
          fields={[
            { name: 'name', label: e.ruleName, required: true, max: 120 },
            { name: 'kind', label: e.kind, kind: 'select', options: choices(e.ruleKinds) },
            { name: 'path', label: e.path, max: 200, helper: e.pathHelp },
            { name: 'reference_repository', label: e.reference, max: 140, helper: e.referenceHelp },
            { name: 'package', label: e.package, max: 214, helper: e.packageHelp },
          ]}
          emptyText={e.noRules}
          render={(rule) => ({
            title: rule.name,
            badge: <Badge>{e.ruleKinds[rule.kind]}</Badge>,
            body: (
              <Text variant="body-sm">
                {[rule.path, rule.reference_repository, rule.package].filter(Boolean).join(' · ')}
              </Text>
            ),
          })}
        />
      </section>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {e.results}
        </Heading>
        <RecordCards<StandardsResult>
          url="/api/v1/engineering/standards-results/"
          revision={revision}
          emptyText={e.noResults}
          render={(result) => ({
            title: `${result.repository_name} · ${result.rule_name}`,
            badge: (
              <StatusBadge tone={result.passed ? 'success' : 'danger'}>
                {result.passed ? e.passes : e.drifts}
              </StatusBadge>
            ),
            body: (
              <>
                {result.detail && <Text variant="body-sm">{result.detail}</Text>}
                <Text variant="caption" tone="secondary">
                  {dates.when(result.checked_at)}
                </Text>
              </>
            ),
          })}
        />
      </section>
    </div>
  );
}

const PROPOSAL_TONES: Record<ArchitectureProposal['status'], StatusTone> = {
  requested: 'neutral',
  draft: 'info',
  accepted: 'success',
  rejected: 'neutral',
};

/** Design decisions: the architecture agent drafts the proposal and its ADR; the owner decides. */
export function ArchitecturePage() {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const e = t.phase3.engineering;
  const owner = auth.user?.role === 'owner';
  const products = useProductChoices(e.noProduct);
  return (
    <RecordCards<ArchitectureProposal>
      url="/api/v1/engineering/proposals/"
      createUrl="/api/v1/engineering/proposals/"
      createLabel={e.addProposal}
      fields={[
        { name: 'title', label: e.title, required: true, max: 200 },
        { name: 'request', label: e.request, kind: 'textarea', required: true },
        { name: 'product', label: e.product, kind: 'select', options: products, numeric: true },
      ]}
      emptyText={e.noProposals}
      render={(item, reload) => ({
        title: item.adr_number
          ? `ADR ${String(item.adr_number).padStart(4, '0')}: ${item.title}`
          : item.title,
        badge: (
          <StatusBadge tone={PROPOSAL_TONES[item.status]}>
            {e.proposalStatus[item.status]}
          </StatusBadge>
        ),
        body: (
          <>
            <div className="flex flex-wrap gap-(--w-space-2)">
              {item.product_name && <Badge>{item.product_name}</Badge>}
              {item.objective_title && <Badge>{item.objective_title}</Badge>}
              {item.written_by_agent && <Badge>{e.byAgent}</Badge>}
            </div>
            <Text variant="body-sm">{item.request}</Text>
            {item.decision && (
              <Row label={e.decision}>
                <Text variant="body-sm">{item.decision}</Text>
              </Row>
            )}
            {item.adr && (
              <Disclosure summary={e.adr}>
                <Text variant="body-sm" className="whitespace-pre-wrap">
                  {item.adr}
                </Text>
              </Disclosure>
            )}
            {owner && (item.status === 'requested' || item.status === 'draft') && (
              <AgentButton
                url={`/api/v1/engineering/proposals/${item.id}/draft/`}
                label={item.status === 'requested' ? e.askAgent : e.askAgainAgent}
                onDone={reload}
              />
            )}
            {owner && item.status === 'draft' && (
              <Moves
                onDone={reload}
                moves={[
                  {
                    key: 'accept',
                    label: e.accept,
                    url: `/api/v1/engineering/proposals/${item.id}/accept/`,
                    primary: true,
                  },
                  {
                    key: 'reject',
                    label: e.reject,
                    url: `/api/v1/engineering/proposals/${item.id}/reject/`,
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
