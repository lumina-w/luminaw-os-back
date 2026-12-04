import type { IconName } from '@lumina-w/w-ui';
import type { ReactNode } from 'react';
import { matchPath } from 'react-router-dom';
import { AgentsPage } from './pages/AgentsPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { EventsPage, RunsPage, SchedulesPage, TriggersPage } from './pages/AutomationsPages';
import { HubIntegrationsPage, IntegrationActivityPage, RepositoriesPage } from './pages/HubPages';
import { ClientsPage } from './pages/ClientsPage';
import { DashboardPage } from './pages/DashboardPage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { ObjectivesPage } from './pages/ObjectivesPage';
import { CompanySettingsPage, DepartmentsPage, OfficeLivePage } from './pages/OfficePages';
import { InvitationsPage } from './pages/InvitationsPage';
import { OpportunitiesPage } from './pages/OpportunitiesPage';
import { PeoplePage } from './pages/PeoplePage';
import { ProcessesPage } from './pages/ProcessesPage';
import { ProductsPage } from './pages/ProductsPage';
import { PublicCatalogPage } from './pages/PublicCatalogPage';
import { ServicesPage } from './pages/ServicesPage';
import { TasksPage } from './pages/TasksPage';
import { ToolsPage } from './pages/ToolsPage';
import type { Section, UserSummary } from './types/api';

export type GroupKey = 'direction' | 'technology' | 'business' | 'operations' | 'administration';

export type ModuleKey =
  | 'dashboard'
  | 'office'
  | 'objectives'
  | 'tasks'
  | 'approvals'
  | 'products'
  | 'engineering'
  | 'design'
  | 'infrastructure'
  | 'security'
  | 'crm'
  | 'sales'
  | 'finance'
  | 'clientProjects'
  | 'marketing'
  | 'customerSuccess'
  | 'agents'
  | 'automations'
  | 'knowledge'
  | 'integrations'
  | 'users'
  | 'audit'
  | 'settings';

/**
 * A tab without `element` has no backend yet: it renders the pending panel with the
 * roadmap stage that delivers it (`docs/business-os-ui-phase-1.md` in luminaw-os-back).
 */
export interface ModuleTab {
  value: string;
  path: string;
  icon: IconName;
  element?: ReactNode;
  stage?: string;
  visible?: (user: UserSummary | null) => boolean;
}

export interface ModuleDefinition {
  key: ModuleKey;
  path: string;
  icon: IconName;
  /** Paths outside `tabs` that still belong to the module (detail pages). */
  extraPaths?: string[];
  element?: ReactNode;
  tabs?: ModuleTab[];
  stage?: string;
  /** Roadmap phase of a module that is not part of Phase 1. */
  plannedPhase?: number;
  visible?: (user: UserSummary | null) => boolean;
}

const isOwner = (user: UserSummary | null) => user?.role === 'owner';
const canSee = (section: Section) => (user: UserSummary | null) =>
  isOwner(user) || Boolean(user?.sections.includes(section));

export const modules: ModuleDefinition[] = [
  { key: 'dashboard', path: '/', icon: 'squares-four', element: <DashboardPage /> },
  {
    key: 'office',
    path: '/office',
    icon: 'compass',
    visible: (user) => isOwner(user) || user?.role === 'read_only',
    tabs: [
      { value: 'live', path: '/office', icon: 'clock', element: <OfficeLivePage /> },
      {
        value: 'departments',
        path: '/office/departments',
        icon: 'users',
        element: <DepartmentsPage />,
      },
      { value: 'runs', path: '/office/runs', icon: 'cpu', element: <RunsPage scope="all" /> },
    ],
  },
  {
    key: 'objectives',
    path: '/objectives',
    icon: 'paper-plane-tilt',
    visible: (user) => isOwner(user) || user?.role === 'read_only',
    tabs: [
      { value: 'all', path: '/objectives', icon: 'list-bullets', element: <ObjectivesPage /> },
    ],
  },
  {
    key: 'tasks',
    path: '/tasks',
    icon: 'check',
    tabs: [
      { value: 'mine', path: '/tasks', icon: 'user', element: <TasksPage view="mine" /> },
      {
        value: 'all',
        path: '/tasks/all',
        icon: 'list-bullets',
        element: <TasksPage view="all" />,
      },
      {
        value: 'scheduled',
        path: '/tasks/scheduled',
        icon: 'calendar-blank',
        element: <SchedulesPage />,
        visible: isOwner,
      },
    ],
  },
  {
    key: 'approvals',
    path: '/approvals',
    icon: 'user-check',
    tabs: [
      {
        value: 'pending',
        path: '/approvals',
        icon: 'bell',
        element: <ApprovalsPage view="pending" />,
      },
      {
        value: 'mine',
        path: '/approvals/mine',
        icon: 'user',
        element: <ApprovalsPage view="mine" />,
      },
      {
        value: 'history',
        path: '/approvals/history',
        icon: 'clock',
        element: <ApprovalsPage view="history" />,
      },
    ],
  },
  {
    key: 'products',
    path: '/products',
    icon: 'stack',
    extraPaths: ['/products/:slug'],
    tabs: [
      { value: 'products', path: '/products', icon: 'stack', element: <ProductsPage /> },
      { value: 'services', path: '/services', icon: 'briefcase', element: <ServicesPage /> },
      {
        value: 'publicCatalog',
        path: '/public-catalog',
        icon: 'list-bullets',
        element: <PublicCatalogPage />,
      },
    ],
  },
  {
    key: 'engineering',
    path: '/engineering',
    icon: 'hash',
    tabs: [
      { value: 'repositories', path: '/engineering', icon: 'logo-github', stage: '1.5' },
      {
        value: 'pullRequests',
        path: '/engineering/pull-requests',
        icon: 'arrow-bend-down-right',
        stage: '1.5',
      },
      { value: 'ci', path: '/engineering/ci', icon: 'check', stage: '1.5' },
    ],
  },
  {
    key: 'design',
    path: '/design',
    icon: 'pencil-simple',
    tabs: [
      { value: 'systems', path: '/design', icon: 'squares-four', stage: '1.5' },
      { value: 'adoption', path: '/design/adoption', icon: 'chart-line-up', stage: '1.5' },
      { value: 'standards', path: '/design/standards', icon: 'file-text', stage: '1.5' },
    ],
  },
  {
    key: 'infrastructure',
    path: '/infrastructure',
    icon: 'globe',
    tabs: [
      { value: 'inventory', path: '/infrastructure', icon: 'stack', stage: '1.5' },
      { value: 'status', path: '/infrastructure/status', icon: 'chart-line-up', stage: '1.5' },
      { value: 'domains', path: '/infrastructure/domains', icon: 'globe', stage: '1.5' },
      { value: 'alerts', path: '/infrastructure/alerts', icon: 'bell', stage: '1.5' },
    ],
  },
  {
    key: 'security',
    path: '/security',
    icon: 'shield-check',
    tabs: [
      { value: 'alerts', path: '/security', icon: 'bell', stage: '1.5' },
      { value: 'checklist', path: '/security/checklist', icon: 'check', stage: '1.5' },
      { value: 'incidents', path: '/security/incidents', icon: 'file-text', stage: '1.5' },
    ],
  },
  {
    key: 'crm',
    path: '/crm',
    icon: 'users',
    visible: canSee('commercial'),
    tabs: [
      { value: 'companies', path: '/crm', icon: 'briefcase', element: <ClientsPage /> },
      { value: 'contacts', path: '/crm/contacts', icon: 'user', stage: '1.7' },
    ],
  },
  {
    key: 'sales',
    path: '/sales',
    icon: 'chart-line-up',
    visible: canSee('commercial'),
    tabs: [
      {
        value: 'opportunities',
        path: '/sales',
        icon: 'list-bullets',
        element: <OpportunitiesPage />,
      },
      { value: 'pipeline', path: '/sales/pipeline', icon: 'squares-four', stage: '1.7' },
      { value: 'tasks', path: '/sales/tasks', icon: 'check', stage: '1.7' },
    ],
  },
  {
    key: 'finance',
    path: '/finance',
    icon: 'coin',
    tabs: [
      { value: 'summary', path: '/finance', icon: 'chart-line-up', stage: '1.5' },
      { value: 'providers', path: '/finance/providers', icon: 'briefcase', stage: '1.5' },
      { value: 'aiCost', path: '/finance/ai-cost', icon: 'cpu', stage: '1.5' },
    ],
  },
  { key: 'clientProjects', path: '/client-projects', icon: 'briefcase', plannedPhase: 2 },
  { key: 'marketing', path: '/marketing', icon: 'rss', plannedPhase: 5 },
  { key: 'customerSuccess', path: '/customer-success', icon: 'chat-circle', plannedPhase: 5 },
  {
    key: 'agents',
    path: '/agents',
    icon: 'cpu',
    visible: isOwner,
    tabs: [
      { value: 'registry', path: '/agents', icon: 'list-bullets', element: <AgentsPage /> },
      { value: 'runs', path: '/agents/runs', icon: 'cpu', element: <RunsPage scope="agents" /> },
    ],
  },
  {
    key: 'automations',
    path: '/automations',
    icon: 'clock',
    visible: isOwner,
    tabs: [
      {
        value: 'scheduled',
        path: '/automations',
        icon: 'calendar-blank',
        element: <SchedulesPage />,
      },
      {
        value: 'events',
        path: '/automations/events',
        icon: 'arrow-bend-down-right',
        element: <TriggersPage />,
      },
      { value: 'queue', path: '/automations/queue', icon: 'stack', element: <RunsPage /> },
      { value: 'log', path: '/automations/log', icon: 'list', element: <EventsPage /> },
    ],
  },
  {
    key: 'knowledge',
    path: '/knowledge',
    icon: 'article',
    visible: canSee('technical'),
    tabs: [
      { value: 'sources', path: '/knowledge', icon: 'magnifying-glass', stage: '1.6' },
      {
        value: 'procedures',
        path: '/knowledge/procedures',
        icon: 'file-text',
        element: <ProcessesPage />,
      },
      { value: 'tools', path: '/knowledge/tools', icon: 'calculator', element: <ToolsPage /> },
    ],
  },
  {
    key: 'integrations',
    path: '/integrations',
    icon: 'share-network',
    visible: (user) => Boolean(user?.permissions.can_view_integrations),
    tabs: [
      { value: 'catalog', path: '/integrations', icon: 'link', element: <HubIntegrationsPage /> },
      {
        value: 'sources',
        path: '/integrations/sources',
        icon: 'share-network',
        element: <IntegrationsPage />,
      },
      {
        value: 'github',
        path: '/integrations/github',
        icon: 'logo-github',
        element: <RepositoriesPage />,
        visible: isOwner,
      },
      {
        value: 'activity',
        path: '/integrations/activity',
        icon: 'list',
        element: <IntegrationActivityPage />,
      },
    ],
  },
  {
    key: 'users',
    path: '/admin/users',
    icon: 'user-plus',
    visible: isOwner,
    tabs: [
      { value: 'users', path: '/admin/users', icon: 'users', element: <PeoplePage /> },
      {
        value: 'invitations',
        path: '/admin/users/invitations',
        icon: 'envelope',
        element: <InvitationsPage />,
      },
      { value: 'roles', path: '/admin/users/roles', icon: 'shield-check', stage: '1.1' },
    ],
  },
  {
    key: 'audit',
    path: '/admin/audit',
    icon: 'list',
    visible: isOwner,
    tabs: [{ value: 'log', path: '/admin/audit', icon: 'list', element: <AuditLogPage /> }],
  },
  {
    key: 'settings',
    path: '/admin/settings',
    icon: 'gear',
    visible: isOwner,
    tabs: [
      {
        value: 'company',
        path: '/admin/settings',
        icon: 'briefcase',
        element: <CompanySettingsPage />,
      },
      {
        value: 'departments',
        path: '/admin/settings/departments',
        icon: 'users',
        element: <DepartmentsPage />,
      },
    ],
  },
];

export const navigationGroups: { key: GroupKey; modules: ModuleKey[] }[] = [
  { key: 'direction', modules: ['dashboard', 'office', 'objectives', 'tasks', 'approvals'] },
  {
    key: 'technology',
    modules: ['products', 'engineering', 'design', 'infrastructure', 'security'],
  },
  {
    key: 'business',
    modules: ['crm', 'sales', 'finance', 'clientProjects', 'marketing', 'customerSuccess'],
  },
  { key: 'operations', modules: ['agents', 'automations', 'knowledge', 'integrations'] },
  { key: 'administration', modules: ['users', 'audit', 'settings'] },
];

/** Old paths kept working after the regrouping into modules. */
export const legacyRedirects: Record<string, string> = {
  '/clients': '/crm',
  '/opportunities': '/sales',
  '/processes': '/knowledge/procedures',
  '/tools': '/knowledge/tools',
};

export function moduleByKey(key: ModuleKey): ModuleDefinition {
  const found = modules.find((module) => module.key === key);
  if (!found) throw new Error(`Unknown module ${key}`);
  return found;
}

export function modulePaths(module: ModuleDefinition): string[] {
  return [module.path, ...(module.tabs ?? []).map((tab) => tab.path), ...(module.extraPaths ?? [])];
}

/** Module that owns a location; a tab path also owns its sub-paths (`/services/:slug`). */
export function moduleForPath(pathname: string): ModuleDefinition | undefined {
  let best: { module: ModuleDefinition; length: number } | undefined;
  for (const module of modules) {
    for (const path of modulePaths(module)) {
      const exact = path === '/' || path.includes(':');
      if (!matchPath({ path, end: exact }, pathname)) continue;
      if (!best || path.length > best.length) best = { module, length: path.length };
    }
  }
  return best?.module;
}

export function activeTab(tabs: ModuleTab[], pathname: string): ModuleTab {
  const matches = tabs.filter((tab) => matchPath({ path: tab.path, end: false }, pathname));
  return matches.sort((a, b) => b.path.length - a.path.length)[0] ?? tabs[0];
}
