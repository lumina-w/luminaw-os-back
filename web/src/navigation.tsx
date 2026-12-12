import { AttentionPanel } from '@/components/attention/AttentionPanel';
import type { IconName } from '@lumina-w/w-ui';
import type { ReactNode } from 'react';
import { matchPath } from 'react-router-dom';
import { AgentsPage } from '@/pages/AgentsPage';
import { ApprovalsPage } from '@/pages/ApprovalsPage';
import { AuditLogPage } from '@/pages/AuditLogPage';
import {
  AICostsPage,
  AutonomyPage,
  PromotionsPage,
  RunReviewsPage,
  WorkflowsPage,
} from '@/pages/AutonomyPages';
import { EventsPage, RunsPage, SchedulesPage, TriggersPage } from '@/pages/AutomationsPages';
import {
  ExchangeRatesPage,
  ExpensesPage,
  FinanceOverviewPage,
  FinanceReportsPage,
  InvoicesPage,
  ProfitabilityPage,
  SubscriptionRevenuePage,
} from '@/pages/FinancePages';
import { HubIntegrationsPage, IntegrationActivityPage, RepositoriesPage } from '@/pages/HubPages';
import { ClientsPage } from '@/pages/ClientsPage';
import { DashboardPage } from '@/pages/DashboardPage';
import {
  BrandAssetsPage,
  DesignCatalogPage,
  DesignReviewsPage,
  TokenChangesPage,
} from '@/pages/DesignPages';
import {
  ArchitecturePage,
  DeploymentsPage,
  EngineeringHistoryPage,
  ReleasesPage,
  StandardsPage,
  TechDebtPage,
} from '@/pages/EngineeringPages';
import { DecisionsPage, ExecutiveDashboardPage, KPIsPage } from '@/pages/ExecutivePages';
import { IntegrationLimitsPage } from '@/pages/GovernancePages';
import { ProductIntelligencePage, RoadmapPage } from '@/pages/IntelligencePages';
import { KnowledgeAskPage, KnowledgeLibraryPage } from '@/pages/KnowledgeBasePages';
import {
  CancellationsPage,
  ChurnRiskPage,
  HelpCenterPage,
  OnboardingPage,
  SatisfactionPage,
  SupportOverviewPage,
  SupportPolicyPage,
  TicketsPage,
} from '@/pages/CustomerSuccessPages';
import {
  CampaignsPage,
  ChannelMetricsPage,
  ContentCalendarPage,
  KeywordsPage,
  MarketingOverviewPage,
  SocialAccountsPage,
} from '@/pages/MarketingPages';
import {
  AvailabilityPage,
  BackupsPage,
  DeploysPage,
  ObservabilityPage,
} from '@/pages/OperationsPages';
import {
  AccessReviewsPage,
  AuditsPage,
  DependencyPolicyPage,
  PrivacyPage,
  RotationsPage,
  SecurityOverviewPage,
  VulnerabilitiesPage,
} from '@/pages/SecurityPages';
import { IntegrationsPage } from '@/pages/IntegrationsPage';
import { ObjectivesPage } from '@/pages/ObjectivesPage';
import { PipelinePage, RolesMatrixPage } from '@/pages/CommercialPages';
import { KnowledgePage } from '@/pages/OrchestrationPages';
import {
  AiCostPage,
  ChecklistPage,
  CostSummaryPage,
  CredentialsPage,
  DesignSystemsPage,
  EngineeringPage,
  IncidentsPage,
  OpsAlertsPage,
  ResourcesPage,
  SecurityAlertsPage,
  SubscriptionsPage,
} from '@/pages/PlatformPages';
import { CompanySettingsPage, DepartmentsPage, OfficeLivePage } from '@/pages/OfficePages';
import { OfficeFloorPage } from '@/pages/OfficeFloorPage';
import { InvitationsPage } from '@/pages/InvitationsPage';
import { LeadsPage } from '@/pages/LeadsPage';
import { OpportunitiesPage } from '@/pages/OpportunitiesPage';
import { PeoplePage } from '@/pages/PeoplePage';
import { ProcessesPage } from '@/pages/ProcessesPage';
import { ProductsPage } from '@/pages/ProductsPage';
import { BacklogPage, ProjectsPage, ProjectTeamPage, SprintsPage } from '@/pages/ProjectPages';
import { PublicCatalogPage } from '@/pages/PublicCatalogPage';
import {
  ContractsPage,
  DemosPage,
  ProposalsPage,
  ProposalTemplatesPage,
  SalesOverviewPage,
} from '@/pages/SalesCyclePages';
import { ServicesPage } from '@/pages/ServicesPage';
import { TasksPage } from '@/pages/TasksPage';
import { ToolsPage } from '@/pages/ToolsPage';
import type { Section, UserSummary } from '@/types/api';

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
const readsAll = (user: UserSummary | null) => isOwner(user) || user?.role === 'read_only';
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
      { value: 'floor', path: '/office', icon: 'house', element: <OfficeFloorPage /> },
      { value: 'live', path: '/office/live', icon: 'clock', element: <OfficeLivePage /> },
      {
        value: 'departments',
        path: '/office/departments',
        icon: 'users',
        element: <DepartmentsPage />,
      },
      { value: 'runs', path: '/office/runs', icon: 'cpu', element: <RunsPage scope="all" /> },
      {
        value: 'attention',
        path: '/office/attention',
        icon: 'bell',
        element: <AttentionPanel />,
      },
      {
        value: 'executive',
        path: '/office/executive',
        icon: 'chart-line-up',
        element: <ExecutiveDashboardPage />,
      },
      { value: 'kpis', path: '/office/kpis', icon: 'hash', element: <KPIsPage /> },
      { value: 'decisions', path: '/office/decisions', icon: 'check', element: <DecisionsPage /> },
    ],
  },
  {
    key: 'objectives',
    path: '/objectives',
    icon: 'paper-plane-tilt',
    visible: (user) => isOwner(user) || user?.role === 'read_only',
    tabs: [
      { value: 'all', path: '/objectives', icon: 'list-bullets', element: <ObjectivesPage /> },
      {
        value: 'workflows',
        path: '/objectives/workflows',
        icon: 'share-network',
        element: <WorkflowsPage />,
      },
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
      {
        value: 'intelligence',
        path: '/product-intelligence',
        icon: 'chart-line-up',
        element: <ProductIntelligencePage />,
        visible: (user) => readsAll(user) || Boolean(user?.sections.includes('catalog')),
      },
      {
        value: 'roadmap',
        path: '/roadmap',
        icon: 'arrow-right',
        element: <RoadmapPage />,
        visible: (user) => readsAll(user) || Boolean(user?.sections.includes('catalog')),
      },
    ],
  },
  {
    key: 'engineering',
    path: '/engineering',
    icon: 'hash',
    visible: readsAll,
    tabs: [
      {
        value: 'repositories',
        path: '/engineering',
        icon: 'logo-github',
        element: <EngineeringPage />,
      },
      {
        value: 'pullRequests',
        path: '/engineering/pull-requests',
        icon: 'arrow-bend-down-right',
        element: <RepositoriesPage />,
        visible: isOwner,
      },
      { value: 'ci', path: '/engineering/ci', icon: 'check', element: <EngineeringPage ciFirst /> },
      {
        value: 'history',
        path: '/engineering/history',
        icon: 'chart-line-up',
        element: <EngineeringHistoryPage />,
      },
      {
        value: 'releases',
        path: '/engineering/releases',
        icon: 'bookmark-simple',
        element: <ReleasesPage />,
      },
      {
        value: 'deployments',
        path: '/engineering/deployments',
        icon: 'paper-plane-tilt',
        element: <DeploymentsPage />,
      },
      { value: 'debt', path: '/engineering/debt', icon: 'list-bullets', element: <TechDebtPage /> },
      {
        value: 'standards',
        path: '/engineering/standards',
        icon: 'shield-check',
        element: <StandardsPage />,
      },
      {
        value: 'architecture',
        path: '/engineering/architecture',
        icon: 'stack',
        element: <ArchitecturePage />,
      },
    ],
  },
  {
    key: 'design',
    path: '/design',
    icon: 'pencil-simple',
    visible: readsAll,
    tabs: [
      {
        value: 'systems',
        path: '/design',
        icon: 'squares-four',
        element: <DesignSystemsPage kind="design" />,
      },
      {
        value: 'adoption',
        path: '/design/adoption',
        icon: 'chart-line-up',
        element: <DesignSystemsPage adoption />,
      },
      {
        value: 'standards',
        path: '/design/standards',
        icon: 'file-text',
        element: <DesignSystemsPage kind="standards" />,
      },
      {
        value: 'catalog',
        path: '/design/catalog',
        icon: 'bookmark-simple',
        element: <DesignCatalogPage />,
      },
      { value: 'tokens', path: '/design/tokens', icon: 'hash', element: <TokenChangesPage /> },
      {
        value: 'reviews',
        path: '/design/reviews',
        icon: 'eye-slash',
        element: <DesignReviewsPage />,
      },
      { value: 'assets', path: '/design/assets', icon: 'heart', element: <BrandAssetsPage /> },
    ],
  },
  {
    key: 'infrastructure',
    path: '/infrastructure',
    icon: 'globe',
    visible: readsAll,
    tabs: [
      {
        value: 'inventory',
        path: '/infrastructure',
        icon: 'stack',
        element: <ResourcesPage view="inventory" />,
      },
      {
        value: 'status',
        path: '/infrastructure/status',
        icon: 'chart-line-up',
        element: <ResourcesPage view="status" />,
      },
      {
        value: 'domains',
        path: '/infrastructure/domains',
        icon: 'globe',
        element: <ResourcesPage view="domains" />,
      },
      { value: 'alerts', path: '/infrastructure/alerts', icon: 'bell', element: <OpsAlertsPage /> },
      {
        value: 'availability',
        path: '/infrastructure/availability',
        icon: 'clock',
        element: <AvailabilityPage />,
      },
      { value: 'backups', path: '/infrastructure/backups', icon: 'copy', element: <BackupsPage /> },
      {
        value: 'observability',
        path: '/infrastructure/observability',
        icon: 'magnifying-glass',
        element: <ObservabilityPage />,
      },
      {
        value: 'deploys',
        path: '/infrastructure/deploys',
        icon: 'paper-plane-tilt',
        element: <DeploysPage />,
      },
    ],
  },
  {
    key: 'security',
    path: '/security',
    icon: 'shield-check',
    visible: readsAll,
    tabs: [
      { value: 'alerts', path: '/security', icon: 'bell', element: <SecurityAlertsPage /> },
      {
        value: 'checklist',
        path: '/security/checklist',
        icon: 'check',
        element: <ChecklistPage />,
      },
      {
        value: 'incidents',
        path: '/security/incidents',
        icon: 'file-text',
        element: <IncidentsPage />,
      },
      {
        value: 'credentials',
        path: '/security/credentials',
        icon: 'shield-check',
        element: <CredentialsPage />,
      },
      {
        value: 'overview',
        path: '/security/overview',
        icon: 'squares-four',
        element: <SecurityOverviewPage />,
      },
      {
        value: 'vulnerabilities',
        path: '/security/vulnerabilities',
        icon: 'bell',
        element: <VulnerabilitiesPage />,
      },
      {
        value: 'audits',
        path: '/security/audits',
        icon: 'magnifying-glass',
        element: <AuditsPage />,
      },
      {
        value: 'dependencies',
        path: '/security/dependencies',
        icon: 'stack',
        element: <DependencyPolicyPage />,
      },
      {
        value: 'access',
        path: '/security/access',
        icon: 'user-check',
        element: <AccessReviewsPage />,
      },
      {
        value: 'rotations',
        path: '/security/rotations',
        icon: 'clock',
        element: <RotationsPage />,
      },
      { value: 'privacy', path: '/security/privacy', icon: 'eye-slash', element: <PrivacyPage /> },
    ],
  },
  {
    key: 'crm',
    path: '/crm',
    icon: 'users',
    visible: canSee('commercial'),
    tabs: [
      { value: 'companies', path: '/crm', icon: 'briefcase', element: <ClientsPage /> },
      { value: 'leads', path: '/crm/leads', icon: 'list-bullets', element: <LeadsPage /> },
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
      {
        value: 'pipeline',
        path: '/sales/pipeline',
        icon: 'squares-four',
        element: <PipelinePage />,
      },
      {
        value: 'tasks',
        path: '/sales/tasks',
        icon: 'check',
        element: <TasksPage view="mine" department="commercial" />,
      },
      {
        value: 'overview',
        path: '/sales/overview',
        icon: 'chart-line-up',
        element: <SalesOverviewPage />,
      },
      {
        value: 'proposals',
        path: '/sales/proposals',
        icon: 'file-text',
        element: <ProposalsPage />,
      },
      {
        value: 'templates',
        path: '/sales/templates',
        icon: 'article',
        visible: isOwner,
        element: <ProposalTemplatesPage />,
      },
      {
        value: 'contracts',
        path: '/sales/contracts',
        icon: 'briefcase',
        element: <ContractsPage />,
      },
      {
        value: 'demos',
        path: '/sales/demos',
        icon: 'calendar-blank',
        element: <DemosPage />,
      },
    ],
  },
  {
    key: 'finance',
    path: '/finance',
    icon: 'coin',
    visible: (user) => user !== null,
    tabs: [
      {
        value: 'overview',
        path: '/finance',
        icon: 'chart-line-up',
        visible: readsAll,
        element: <FinanceOverviewPage />,
      },
      {
        value: 'revenue',
        path: '/finance/revenue',
        icon: 'coin',
        visible: readsAll,
        element: <SubscriptionRevenuePage />,
      },
      {
        value: 'profitability',
        path: '/finance/profitability',
        icon: 'calculator',
        visible: readsAll,
        element: <ProfitabilityPage />,
      },
      {
        value: 'invoices',
        path: '/finance/invoices',
        icon: 'file-text',
        visible: readsAll,
        element: <InvoicesPage />,
      },
      {
        value: 'expenses',
        path: '/finance/expenses',
        icon: 'list-bullets',
        element: <ExpensesPage />,
      },
      {
        value: 'summary',
        path: '/finance/costs',
        icon: 'stack',
        visible: readsAll,
        element: <CostSummaryPage />,
      },
      {
        value: 'providers',
        path: '/finance/providers',
        icon: 'briefcase',
        visible: readsAll,
        element: <SubscriptionsPage />,
      },
      {
        value: 'aiCost',
        path: '/finance/ai-cost',
        icon: 'cpu',
        visible: readsAll,
        element: <AiCostPage />,
      },
      {
        value: 'rates',
        path: '/finance/rates',
        icon: 'globe',
        visible: readsAll,
        element: <ExchangeRatesPage />,
      },
      {
        value: 'reports',
        path: '/finance/reports',
        icon: 'article',
        visible: readsAll,
        element: <FinanceReportsPage />,
      },
    ],
  },
  {
    key: 'clientProjects',
    path: '/client-projects',
    icon: 'briefcase',
    visible: (user) => user !== null,
    tabs: [
      { value: 'projects', path: '/client-projects', icon: 'briefcase', element: <ProjectsPage /> },
      {
        value: 'backlog',
        path: '/client-projects/backlog',
        icon: 'list-bullets',
        element: <BacklogPage />,
      },
      {
        value: 'sprints',
        path: '/client-projects/sprints',
        icon: 'squares-four',
        element: <SprintsPage />,
      },
      { value: 'team', path: '/client-projects/team', icon: 'users', element: <ProjectTeamPage /> },
    ],
  },
  {
    key: 'marketing',
    path: '/marketing',
    icon: 'rss',
    visible: canSee('commercial'),
    tabs: [
      {
        value: 'overview',
        path: '/marketing',
        icon: 'chart-line-up',
        element: <MarketingOverviewPage />,
      },
      {
        value: 'campaigns',
        path: '/marketing/campaigns',
        icon: 'compass',
        element: <CampaignsPage />,
      },
      {
        value: 'calendar',
        path: '/marketing/calendar',
        icon: 'calendar-blank',
        element: <ContentCalendarPage />,
      },
      {
        value: 'review',
        path: '/marketing/review',
        icon: 'check',
        element: <ContentCalendarPage review />,
      },
      {
        value: 'accounts',
        path: '/marketing/accounts',
        icon: 'share-network',
        element: <SocialAccountsPage />,
      },
      {
        value: 'metrics',
        path: '/marketing/metrics',
        icon: 'list-bullets',
        element: <ChannelMetricsPage />,
      },
      {
        value: 'seo',
        path: '/marketing/seo',
        icon: 'magnifying-glass',
        element: <KeywordsPage />,
      },
    ],
  },
  {
    key: 'customerSuccess',
    path: '/customer-success',
    icon: 'chat-circle',
    visible: canSee('commercial'),
    tabs: [
      {
        value: 'overview',
        path: '/customer-success',
        icon: 'chart-line-up',
        element: <SupportOverviewPage />,
      },
      {
        value: 'tickets',
        path: '/customer-success/tickets',
        icon: 'mailbox',
        element: <TicketsPage />,
      },
      {
        value: 'onboarding',
        path: '/customer-success/onboarding',
        icon: 'user-plus',
        element: <OnboardingPage />,
      },
      {
        value: 'satisfaction',
        path: '/customer-success/satisfaction',
        icon: 'heart',
        element: <SatisfactionPage />,
      },
      {
        value: 'churn',
        path: '/customer-success/churn',
        icon: 'bell',
        element: <ChurnRiskPage />,
      },
      {
        value: 'cancellations',
        path: '/customer-success/cancellations',
        icon: 'x',
        element: <CancellationsPage />,
      },
      {
        value: 'help',
        path: '/customer-success/help',
        icon: 'article',
        element: <HelpCenterPage />,
      },
      {
        value: 'policy',
        path: '/customer-success/policy',
        icon: 'clock',
        element: <SupportPolicyPage />,
      },
    ],
  },
  {
    key: 'agents',
    path: '/agents',
    icon: 'cpu',
    visible: isOwner,
    tabs: [
      { value: 'registry', path: '/agents', icon: 'list-bullets', element: <AgentsPage /> },
      { value: 'runs', path: '/agents/runs', icon: 'cpu', element: <RunsPage scope="agents" /> },
      { value: 'autonomy', path: '/agents/autonomy', icon: 'arrow-up', element: <AutonomyPage /> },
      { value: 'reviews', path: '/agents/reviews', icon: 'check', element: <RunReviewsPage /> },
      {
        value: 'promotions',
        path: '/agents/promotions',
        icon: 'shield-check',
        element: <PromotionsPage />,
      },
      { value: 'costs', path: '/agents/costs', icon: 'coin', element: <AICostsPage /> },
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
      {
        value: 'sources',
        path: '/knowledge',
        icon: 'magnifying-glass',
        element: <KnowledgePage />,
      },
      {
        value: 'procedures',
        path: '/knowledge/procedures',
        icon: 'file-text',
        element: <ProcessesPage />,
      },
      { value: 'tools', path: '/knowledge/tools', icon: 'calculator', element: <ToolsPage /> },
      {
        value: 'library',
        path: '/knowledge/library',
        icon: 'article',
        element: <KnowledgeLibraryPage />,
      },
      { value: 'ask', path: '/knowledge/ask', icon: 'chat-circle', element: <KnowledgeAskPage /> },
      {
        value: 'freshness',
        path: '/knowledge/freshness',
        icon: 'clock',
        element: <KnowledgeLibraryPage stale />,
      },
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
      {
        value: 'limits',
        path: '/integrations/limits',
        icon: 'chart-line-up',
        element: <IntegrationLimitsPage />,
        visible: readsAll,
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
      {
        value: 'roles',
        path: '/admin/users/roles',
        icon: 'shield-check',
        element: <RolesMatrixPage />,
      },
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
