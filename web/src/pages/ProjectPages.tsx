import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Heading,
  Notice,
  Row,
  Select,
  StatusBadge,
  Text,
  type StatusTone,
} from '@lumina-w/w-ui';
import { LoadingPage } from '../components/layout/LoadingPage';
import { RecordCards, RecordForm } from '../components/platform/RecordCards';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { apiRequest } from '../lib/api';
import { useQueuedNotice } from '../hooks/useQueuedNotice';
import { apiMessage } from '../lib/work';
import type {
  Client,
  ClientProject,
  Deliverable,
  Milestone,
  Product,
  ProjectFigures,
  ProjectMember,
  Service,
  Sprint,
  SprintBoard,
  SprintReport,
  Story,
} from '../types/api';
import { useFetch } from './HubPages';

const list = <T,>(data: T[] | null) => (Array.isArray(data) ? data : []);

const PROJECT_TONES: Record<ClientProject['status'], StatusTone> = {
  planning: 'info',
  active: 'success',
  on_hold: 'warning',
  done: 'neutral',
  cancelled: 'neutral',
};

/** The project the tab works on, kept in the URL (?project=) so it survives a reload. */
function useProjectChoice() {
  const projects = useFetch<ClientProject[]>('/api/v1/projects/');
  const [params, setParams] = useSearchParams();
  const items = list(projects.data);
  const chosen = items.find((item) => String(item.id) === params.get('project')) ?? items[0];
  return {
    loading: projects.loading,
    failed: projects.failed,
    projects: items,
    project: chosen ?? null,
    choose: (id: string) => setParams({ project: id }),
  };
}

function ProjectPicker({
  projects,
  project,
  choose,
}: {
  projects: ClientProject[];
  project: ClientProject | null;
  choose: (id: string) => void;
}) {
  const { t } = useLanguage();
  return (
    <Field label={t.projects.project}>
      {(control) => (
        <Select
          {...control}
          name="project"
          options={projects.map((item) => ({ value: String(item.id), label: item.name }))}
          emptyText={t.common.noOptions}
          value={project ? String(project.id) : ''}
          onValueChange={choose}
        />
      )}
    </Field>
  );
}

/** Wraps a tab that needs a chosen project. */
function WithProject({ children }: { children: (project: ClientProject) => React.ReactNode }) {
  const { t } = useLanguage();
  const choice = useProjectChoice();
  if (choice.loading) return <LoadingPage />;
  if (choice.failed) return <Notice tone="danger">{t.work.loadError}</Notice>;
  if (!choice.project) return <EmptyState title={t.projects.noProjects} />;
  return (
    <div className="grid gap-(--w-space-6)">
      <div className="flex flex-wrap items-end gap-(--w-space-4)">
        <ProjectPicker {...choice} />
      </div>
      {children(choice.project)}
    </div>
  );
}

function money(locale: string, amount: string | null, currency: string) {
  if (amount === null || amount === '') return '';
  return `${new Intl.NumberFormat(locale).format(Number(amount))} ${currency}`;
}

function Figures({ project }: { project: ClientProject }) {
  const { locale, t } = useLanguage();
  const p = t.projects;
  const { data, loading } = useFetch<ProjectFigures>(`/api/v1/projects/${project.id}/figures/`);
  if (loading || !data || data.points_total === undefined) return null;
  return (
    <div className="grid gap-(--w-space-1)">
      <Row label={p.hours}>
        <Text variant="caption">
          {p.hoursValue
            .replace('{actual}', data.actual_hours)
            .replace('{estimated}', data.estimated_hours)}
        </Text>
      </Row>
      {data.hours_cost !== null && (
        <Row label={p.hoursCost}>
          <Text variant="caption">{money(locale, data.hours_cost, data.currency)}</Text>
        </Row>
      )}
      <Row label={p.aiCost}>
        <Text variant="caption">{`${data.ai_cost_usd} USD`}</Text>
      </Row>
      <Row label={p.points}>
        <Text variant="caption">{`${data.points_done} / ${data.points_total}`}</Text>
      </Row>
      {data.velocity.length > 0 && (
        <Row label={p.velocity}>
          <Text variant="caption">{data.velocity.join(' · ')}</Text>
        </Row>
      )}
    </div>
  );
}

/** Client projects: who, budget, dates and planned against actual. */
export function ProjectsPage() {
  const { locale, t } = useLanguage();
  const { auth } = useAuth();
  const p = t.projects;
  const owner = auth.user?.role === 'owner';
  const clients = useFetch<Client[]>(owner ? '/api/v1/clients/' : null);
  const products = useFetch<Product[]>(owner ? '/api/v1/products/' : null);
  const services = useFetch<Service[]>(owner ? '/api/v1/services/' : null);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const day = (value: string | null) =>
    value ? dates.format(new Date(`${value}T12:00:00`)) : p.noDate;

  return (
    <RecordCards<ClientProject>
      url="/api/v1/projects/"
      createUrl="/api/v1/projects/"
      createLabel={p.newProject}
      canCreate={owner}
      fields={[
        { name: 'name', label: p.name, required: true, max: 160 },
        {
          name: 'client',
          label: p.client,
          kind: 'select',
          required: true,
          numeric: true,
          options: list(clients.data).map((item) => ({ value: String(item.id), label: item.name })),
        },
        {
          name: 'service',
          label: p.service,
          kind: 'select',
          numeric: true,
          options: list(services.data).map((item) => ({
            value: String(item.id),
            label: item.name,
          })),
        },
        {
          name: 'product',
          label: p.product,
          kind: 'select',
          numeric: true,
          options: list(products.data).map((item) => ({
            value: String(item.id),
            label: item.name,
          })),
        },
        { name: 'start_date', label: p.startDate, kind: 'date' },
        { name: 'target_date', label: p.targetDate, kind: 'date' },
        { name: 'sprint_length_days', label: p.sprintLength, kind: 'number', numeric: true },
        { name: 'budget', label: p.budget, kind: 'number' },
        { name: 'currency', label: p.currency, max: 3 },
        { name: 'estimated_hours', label: p.estimatedHours, kind: 'number' },
        { name: 'hourly_cost', label: p.hourlyCost, kind: 'number' },
        {
          name: 'requirements',
          label: p.requirements,
          kind: 'textarea',
          helper: p.requirementsHelp,
        },
        { name: 'description', label: p.description, kind: 'textarea' },
      ]}
      initial={{ sprint_length_days: '14' }}
      emptyText={p.noProjects}
      render={(project) => ({
        title: project.name,
        badge: (
          <StatusBadge tone={PROJECT_TONES[project.status]}>{p.status[project.status]}</StatusBadge>
        ),
        body: (
          <>
            <Text variant="caption" tone="secondary">
              {[
                project.client_name,
                project.service_name ?? project.product_name,
                project.budget ? money(locale, project.budget, project.currency) : '',
                p.dates
                  .replace('{start}', day(project.start_date))
                  .replace('{end}', day(project.target_date)),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {project.repository_names.length > 0 && (
              <div className="flex flex-wrap gap-(--w-space-2)">
                {project.repository_names.map((name) => (
                  <Badge key={name}>{name}</Badge>
                ))}
              </div>
            )}
            <Figures project={project} />
          </>
        ),
      })}
    />
  );
}

/** The product backlog: stories outside any sprint, and the product agent that writes them. */
export function BacklogPage() {
  return <WithProject>{(project) => <Backlog key={project.id} project={project} />}</WithProject>;
}

function Backlog({ project }: { project: ClientProject }) {
  const { t } = useLanguage();
  const p = t.projects;
  const members = useFetch<ProjectMember[]>(`/api/v1/project-members/?project=${project.id}`);
  const sprints = useFetch<Sprint[]>(`/api/v1/project-sprints/?project=${project.id}`);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'info' | 'danger'; text: string } | null>(null);
  const queued = useQueuedNotice();
  const open = list(sprints.data).filter(
    (item) => item.status === 'planned' || item.status === 'active',
  );

  async function askAgent() {
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiRequest<{ queued: boolean; status?: string; error?: string }>(
        `/api/v1/projects/${project.id}/write-stories/`,
        { method: 'POST', body: '{}' },
      );
      if (result.queued) setMessage({ tone: 'info', text: p.agentQueued });
      else if (result.status === 'failed')
        setMessage({ tone: 'danger', text: result.error || t.work.actionError });
      setRevision((previous) => previous + 1);
    } catch (err) {
      setMessage({ tone: 'danger', text: apiMessage(err, t.work.actionError) });
    } finally {
      setBusy(false);
    }
  }

  async function move(story: Story, sprint: string, reload: () => void) {
    setMessage(null);
    try {
      await apiRequest(`/api/v1/project-stories/${story.id}/move/`, {
        method: 'POST',
        body: JSON.stringify({ sprint: sprint ? Number(sprint) : null }),
      });
      reload();
    } catch (err) {
      if (!queued(err)) setMessage({ tone: 'danger', text: apiMessage(err, t.work.actionError) });
    }
  }

  return (
    <div className="grid gap-(--w-space-4)">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <RecordCards<Story>
        url={`/api/v1/project-stories/?project=${project.id}&sprint=backlog`}
        createUrl="/api/v1/project-stories/"
        createLabel={p.newStory}
        canCreate
        revision={revision}
        initial={{ project: String(project.id) }}
        fields={[
          {
            name: 'project',
            label: p.project,
            kind: 'select',
            required: true,
            numeric: true,
            options: [{ value: String(project.id), label: project.name }],
          },
          { name: 'title', label: p.storyTitle, required: true, max: 200 },
          { name: 'description', label: p.description, kind: 'textarea' },
          { name: 'points', label: p.points, kind: 'number', numeric: true },
          { name: 'estimate_hours', label: p.estimateHours, kind: 'number' },
          {
            name: 'assignee',
            label: p.assignee,
            kind: 'select',
            numeric: true,
            options: list(members.data).map((item) => ({
              value: String(item.user),
              label: item.is_agent ? `${item.name} (${p.agent})` : item.name,
            })),
          },
        ]}
        toolbar={
          <Button
            type="button"
            variant="ghost"
            icon="cpu"
            loading={busy}
            loadingLabel={p.writing}
            onClick={() => void askAgent()}
          >
            {p.askAgent}
          </Button>
        }
        emptyText={p.backlogEmpty}
        render={(story, reload) => ({
          title: story.title,
          badge:
            story.points !== null ? (
              <Badge>{p.pointsValue.replace('{points}', String(story.points))}</Badge>
            ) : undefined,
          body: (
            <>
              {story.description && <Text variant="body-sm">{story.description}</Text>}
              {story.acceptance_criteria.length > 0 && (
                <ul className="grid gap-(--w-space-1)">
                  {story.acceptance_criteria.map((line) => (
                    <li key={line}>
                      <Text variant="caption" tone="secondary">{`✓ ${line}`}</Text>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-(--w-space-2)">
                {story.written_by_agent && <Badge>{p.byAgent}</Badge>}
                {story.assignee_name && <Badge>{story.assignee_name}</Badge>}
              </div>
              {open.length > 0 && (
                <Field label={p.moveTo}>
                  {(control) => (
                    <Select
                      {...control}
                      name={`sprint-${story.id}`}
                      options={open.map((item) => ({
                        value: String(item.id),
                        label: p.sprintName.replace('{number}', String(item.number)),
                      }))}
                      emptyText={t.common.noOptions}
                      value=""
                      onValueChange={(value) => void move(story, value, reload)}
                    />
                  )}
                </Field>
              )}
            </>
          ),
        })}
      />
    </div>
  );
}

const COLUMNS: (keyof SprintBoard)[] = ['todo', 'in_progress', 'blocked', 'done'];

function Board({ sprint }: { sprint: Sprint }) {
  const { t } = useLanguage();
  const p = t.projects;
  const { data, loading } = useFetch<SprintBoard>(`/api/v1/project-sprints/${sprint.id}/board/`);
  if (loading || !data || !data.todo) return <LoadingPage />;
  return (
    <div className="grid gap-(--w-space-3) md:grid-cols-2 xl:grid-cols-4">
      {COLUMNS.map((column) => (
        <section key={column} className="grid content-start gap-(--w-space-2)">
          <Text variant="label-md">{`${p.columns[column]} (${data[column].length})`}</Text>
          {data[column].map((story) => (
            <Card key={story.id} className="grid gap-(--w-space-1) wrap-anywhere">
              <Text variant="body-sm">{story.title}</Text>
              <Text variant="caption" tone="secondary">
                {[
                  story.assignee_name,
                  story.points !== null
                    ? p.pointsValue.replace('{points}', String(story.points))
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </Card>
          ))}
        </section>
      ))}
    </div>
  );
}

function ReportPanel({ sprint, onChanged }: { sprint: Sprint; onChanged: () => void }) {
  const { t } = useLanguage();
  const { auth } = useAuth();
  const p = t.projects;
  const owner = auth.user?.role === 'owner';
  const [report, setReport] = useState<SprintReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sprint.report === null) return;
    apiRequest<SprintReport>(`/api/v1/sprint-reports/${sprint.report}/`)
      .then(setReport)
      .catch(() => setReport(null));
  }, [sprint.report]);

  async function call(url: string) {
    setBusy(true);
    setError(null);
    try {
      setReport(await apiRequest<SprintReport>(url, { method: 'POST', body: '{}' }));
      onChanged();
    } catch (err) {
      setError(apiMessage(err, t.work.actionError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="section" className="grid gap-(--w-space-3) wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-(--w-space-2)">
        <Heading level={3} variant="heading-xs">
          {p.clientReport}
        </Heading>
        {report && (
          <StatusBadge tone={report.status === 'sent' ? 'success' : 'info'}>
            {p.reportStatus[report.status]}
          </StatusBadge>
        )}
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      {report ? (
        <Text variant="body-sm" className="whitespace-pre-wrap">
          {report.body}
        </Text>
      ) : (
        <Text variant="body-sm" tone="secondary">
          {p.noReport}
        </Text>
      )}
      <div className="flex flex-wrap gap-(--w-space-2)">
        {report?.status !== 'sent' && (
          <Button
            type="button"
            size="compact"
            variant="secondary"
            icon="file-text"
            loading={busy}
            loadingLabel={p.writing}
            onClick={() => void call(`/api/v1/project-sprints/${sprint.id}/report/`)}
          >
            {report ? p.rewriteReport : p.writeReport}
          </Button>
        )}
        {report?.status === 'draft' && owner && (
          <Button
            type="button"
            size="compact"
            icon="check"
            loading={busy}
            loadingLabel={t.work.saving}
            onClick={() => void call(`/api/v1/sprint-reports/${report.id}/approve/`)}
          >
            {p.approveReport}
          </Button>
        )}
        {report?.status === 'approved' && (
          <Button
            type="button"
            size="compact"
            icon="paper-plane-tilt"
            loading={busy}
            loadingLabel={t.work.saving}
            onClick={() => void call(`/api/v1/sprint-reports/${report.id}/mark-sent/`)}
          >
            {p.markReportSent}
          </Button>
        )}
      </div>
    </Card>
  );
}

/** Sprints: planning, the board, review, retrospective and the client report. */
export function SprintsPage() {
  return <WithProject>{(project) => <Sprints key={project.id} project={project} />}</WithProject>;
}

function Sprints({ project }: { project: ClientProject }) {
  const { locale, t } = useLanguage();
  const p = t.projects;
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const day = (value: string) => dates.format(new Date(`${value}T12:00:00`));
  const [revision, setRevision] = useState(0);
  const [form, setForm] = useState<{ kind: 'review' | 'close'; sprint: Sprint } | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const queued = useQueuedNotice();
  const [error, setError] = useState<string | null>(null);

  async function start(sprint: Sprint) {
    setError(null);
    try {
      await apiRequest(`/api/v1/project-sprints/${sprint.id}/start/`, {
        method: 'POST',
        body: '{}',
      });
      setRevision((previous) => previous + 1);
    } catch (err) {
      if (!queued(err)) setError(apiMessage(err, t.work.actionError));
    }
  }

  return (
    <div className="grid gap-(--w-space-4)">
      {error && <Notice tone="danger">{error}</Notice>}
      <RecordCards<Sprint>
        url={`/api/v1/project-sprints/?project=${project.id}`}
        createUrl="/api/v1/project-sprints/"
        createLabel={p.planSprint}
        canCreate
        revision={revision}
        initial={{ project: String(project.id) }}
        fields={[
          {
            name: 'project',
            label: p.project,
            kind: 'select',
            required: true,
            numeric: true,
            options: [{ value: String(project.id), label: project.name }],
          },
          { name: 'goal', label: p.goal, max: 300 },
          { name: 'start_date', label: p.startDate, kind: 'date', helper: p.startHelp },
        ]}
        emptyText={p.noSprints}
        render={(sprint) => ({
          title: p.sprintName.replace('{number}', String(sprint.number)),
          badge: (
            <StatusBadge tone={sprint.status === 'active' ? 'success' : 'neutral'}>
              {p.sprintStatus[sprint.status]}
            </StatusBadge>
          ),
          body: (
            <>
              <Text variant="caption" tone="secondary">
                {[
                  sprint.goal,
                  `${day(sprint.start_date)} - ${day(sprint.end_date)}`,
                  `${sprint.points_done} / ${sprint.points_planned} ${p.pointsShort}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {sprint.review_notes && (
                <Text variant="caption">{`${p.reviewNotes}: ${sprint.review_notes}`}</Text>
              )}
              {sprint.status === 'closed' && (
                <Text variant="caption" className="whitespace-pre-wrap">
                  {[
                    sprint.went_well && `${p.wentWell}: ${sprint.went_well}`,
                    sprint.to_improve && `${p.toImprove}: ${sprint.to_improve}`,
                    sprint.action_items && `${p.actionItems}: ${sprint.action_items}`,
                  ]
                    .filter(Boolean)
                    .join('\n')}
                </Text>
              )}
              <div className="flex flex-wrap gap-(--w-space-2)">
                {sprint.status === 'planned' && (
                  <Button
                    type="button"
                    size="compact"
                    icon="check"
                    onClick={() => void start(sprint)}
                  >
                    {p.startSprint}
                  </Button>
                )}
                {sprint.status === 'active' && (
                  <Button
                    type="button"
                    size="compact"
                    variant="secondary"
                    icon="eye-slash"
                    onClick={() => setForm({ kind: 'review', sprint })}
                  >
                    {p.reviewSprint}
                  </Button>
                )}
                {sprint.status === 'review' && (
                  <Button
                    type="button"
                    size="compact"
                    variant="secondary"
                    icon="check"
                    onClick={() => setForm({ kind: 'close', sprint })}
                  >
                    {p.closeSprint}
                  </Button>
                )}
                <Button
                  type="button"
                  size="compact"
                  variant="ghost"
                  icon="squares-four"
                  onClick={() => setShown(shown === sprint.id ? null : sprint.id)}
                >
                  {shown === sprint.id ? p.hideBoard : p.showBoard}
                </Button>
              </div>
              {shown === sprint.id && (
                <>
                  <Board sprint={sprint} />
                  {(sprint.status === 'review' || sprint.status === 'closed') && (
                    <ReportPanel
                      sprint={sprint}
                      onChanged={() => setRevision((previous) => previous + 1)}
                    />
                  )}
                </>
              )}
            </>
          ),
        })}
      />
      <RecordForm
        open={form !== null}
        title={form?.kind === 'review' ? p.reviewSprint : p.closeSprint}
        submitLabel={form?.kind === 'review' ? p.reviewSprint : p.closeSprint}
        url={form ? `/api/v1/project-sprints/${form.sprint.id}/${form.kind}/` : ''}
        fields={
          form?.kind === 'review'
            ? [{ name: 'notes', label: p.reviewNotes, kind: 'textarea' }]
            : [
                { name: 'went_well', label: p.wentWell, kind: 'textarea' },
                { name: 'to_improve', label: p.toImprove, kind: 'textarea' },
                { name: 'action_items', label: p.actionItems, kind: 'textarea' },
              ]
        }
        onClose={() => setForm(null)}
        onSaved={() => setRevision((previous) => previous + 1)}
      />
    </div>
  );
}

/** The team (people and agents), deliverables and milestones of a project. */
export function ProjectTeamPage() {
  return <WithProject>{(project) => <Team key={project.id} project={project} />}</WithProject>;
}

function Team({ project }: { project: ClientProject }) {
  const { locale, t } = useLanguage();
  const { auth } = useAuth();
  const p = t.projects;
  const owner = auth.user?.role === 'owner';
  const candidates = useFetch<{ id: number; name: string; is_agent: boolean }[]>(
    owner ? '/api/v1/projects/team-candidates/' : null,
  );
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const day = (value: string | null) =>
    value ? dates.format(new Date(`${value}T12:00:00`)) : p.noDate;
  const projectField = {
    name: 'project',
    label: p.project,
    kind: 'select' as const,
    required: true,
    numeric: true,
    options: [{ value: String(project.id), label: project.name }],
  };
  const initial = { project: String(project.id) };

  return (
    <div className="grid gap-(--w-space-8)">
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {p.team}
        </Heading>
        <RecordCards<ProjectMember>
          url={`/api/v1/project-members/?project=${project.id}`}
          createUrl="/api/v1/project-members/"
          createLabel={p.addMember}
          canCreate={owner}
          initial={{ ...initial, role: 'developer' }}
          fields={[
            projectField,
            {
              name: 'user',
              label: p.person,
              kind: 'select',
              required: true,
              numeric: true,
              options: list(candidates.data).map((item) => ({
                value: String(item.id),
                label: item.is_agent ? `${item.name} (${p.agent})` : item.name,
              })),
            },
            {
              name: 'role',
              label: p.role,
              kind: 'select',
              required: true,
              options: (Object.keys(p.roles) as (keyof typeof p.roles)[]).map((value) => ({
                value,
                label: p.roles[value],
              })),
            },
          ]}
          emptyText={p.noMembers}
          render={(member) => ({
            title: member.name,
            badge: <Badge>{p.roles[member.role]}</Badge>,
            body: member.is_agent ? (
              <Text variant="caption" tone="secondary">
                {p.agent}
              </Text>
            ) : null,
          })}
        />
      </section>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {p.deliverables}
        </Heading>
        <RecordCards<Deliverable>
          url={`/api/v1/project-deliverables/?project=${project.id}`}
          createUrl="/api/v1/project-deliverables/"
          createLabel={p.addDeliverable}
          canCreate
          initial={{ ...initial, status: 'pending' }}
          fields={[
            projectField,
            { name: 'title', label: p.storyTitle, required: true, max: 200 },
            { name: 'due_date', label: p.dueDate, kind: 'date' },
            {
              name: 'status',
              label: p.statusLabel,
              kind: 'select',
              required: true,
              options: (['pending', 'delivered', 'accepted'] as const).map((value) => ({
                value,
                label: p.deliverableStatus[value],
              })),
            },
            { name: 'url', label: p.link, kind: 'url' },
          ]}
          emptyText={p.noDeliverables}
          render={(item) => ({
            title: item.title,
            badge: (
              <StatusBadge tone={item.status === 'accepted' ? 'success' : 'neutral'}>
                {p.deliverableStatus[item.status]}
              </StatusBadge>
            ),
            body: (
              <Text variant="caption" tone="secondary">
                {p.dueOn.replace('{date}', day(item.due_date))}
              </Text>
            ),
          })}
        />
      </section>
      <section className="grid gap-(--w-space-3)">
        <Heading level={2} variant="heading-sm">
          {p.milestones}
        </Heading>
        <RecordCards<Milestone>
          url={`/api/v1/project-milestones/?project=${project.id}`}
          createUrl="/api/v1/project-milestones/"
          createLabel={p.addMilestone}
          canCreate
          initial={initial}
          fields={[
            projectField,
            { name: 'title', label: p.storyTitle, required: true, max: 200 },
            { name: 'date', label: p.dueDate, kind: 'date', required: true },
          ]}
          emptyText={p.noMilestones}
          render={(item) => ({
            title: item.title,
            badge: item.reached ? <StatusBadge tone="success">{p.reached}</StatusBadge> : undefined,
            body: (
              <Text variant="caption" tone="secondary">
                {day(item.date)}
              </Text>
            ),
          })}
        />
      </section>
    </div>
  );
}
