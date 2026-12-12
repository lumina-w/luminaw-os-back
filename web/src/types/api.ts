export type RoleName = 'owner' | 'development' | 'commercial' | 'read_only' | null;

export type Section = 'catalog' | 'technical' | 'commercial';

export type PrincipalKind = 'human' | 'agent';

export type AccountStatus = 'owner' | 'active' | 'pending' | 'rejected' | 'suspended' | null;

export type InvitableRole = 'development' | 'commercial' | 'read_only';

export interface UserPermissions {
  can_view: boolean;
  can_edit_crm: boolean;
  can_edit_catalog: boolean;
  can_view_integrations: boolean;
}

export interface UserSummary {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  initials: string;
  role: RoleName;
  /** Versioned URL of the profile photo, or null for initials. Absent from an older API. */
  photo_url?: string | null;
  /** Saved interface language; empty follows the browser. */
  language?: '' | 'en' | 'es';
  /** IANA time zone the person reads dates in. */
  timezone?: string;
  date_joined?: string;
  last_login?: string | null;
  /** pending, rejected and suspended accounts have no access yet. */
  account_status: AccountStatus;
  kind?: PrincipalKind;
  is_staff: boolean;
  is_superuser: boolean;
  /** Sections the user may read; client data and commercial modules need `commercial`. */
  sections: Section[];
  /** Assigned products, or null when every product is in scope. */
  product_ids: number[] | null;
  /** Sections where the user's writes become approval requests. */
  requestable_sections: Section[];
  permissions: UserPermissions;
}

/** `/api/v1/profile/details/`: read-only facts the profile shows beyond the summary. */
export type DocumentType = 'cc' | 'ce' | 'ti' | 'pa' | 'ppt';

export interface ProfileDetails {
  job_title: string;
  id_document_type: DocumentType | '';
  id_document: string;
  phone: string;
  birth_date: string | null;
  departments: { key: string; label: string }[];
  all_products: boolean;
  products: { id: number; name: string }[];
  sections: Section[];
  requestable_sections: Section[];
  can_request_changes: boolean;
  account_status: AccountStatus;
  date_joined: string;
  last_login: string | null;
  invited_by: string | null;
  invited_at: string | null;
  approved_at: string | null;
  mfa_since: string | null;
  password_changed_at: string | null;
  language: '' | 'en' | 'es';
  timezone: string;
}

export interface ProfileSession {
  id: number;
  user_agent: string;
  created_at: string;
  expires_at: string;
  current: boolean;
}

export interface ProfileActivityItem {
  kind: 'change' | 'sign_in';
  action: string;
  object_type: string;
  object_label: string;
  note: string;
  at: string;
}

export interface ProfileActivityPage {
  count: number;
  page: number;
  page_size: number;
  results: ProfileActivityItem[];
}

export interface AuthState {
  authenticated: boolean;
  mfa_verified: boolean;
  mfa_enrolled: boolean;
  user: UserSummary | null;
}

export interface MfaSetupPayload {
  secret: string;
  otpauth_url: string;
  qr_svg: string;
}

export interface ExternalLink {
  id: number;
  name: string;
  url: string;
  description: string;
  product: number | null;
  service: number | null;
}

export interface CommercialRelationship {
  id: number;
  client: number;
  client_name: string;
  client_contact_name: string;
  client_email: string;
  product: number | null;
  product_name: string | null;
  service: number | null;
  service_name: string | null;
  terra_account_url: string;
  source: 'manual' | 'opportunity_won';
  created_at: string;
}

export interface SourceHealth {
  state: string;
  data_as_of: string | null;
  lag_seconds: number | null;
  stale: boolean;
  contract_version: string | null;
  capabilities: string[];
}

export type ProfileCommercialStatus =
  'internal' | 'beta' | 'presale' | 'live' | 'paused' | 'discontinued';

export type ProfileLinkKind =
  | 'repository'
  | 'documentation'
  | 'design'
  | 'dashboard'
  | 'monitoring'
  | 'status'
  | 'support'
  | 'legal'
  | 'marketing'
  | 'other';

/** Producer-owned commercial profile (internal contract 1.1.0), replicated by the OS. */
export interface ProductProfile {
  display_name: string | null;
  summary: string | null;
  value_proposition: string | null;
  commercial_status: ProfileCommercialStatus | null;
  in_production: boolean | null;
  launched_on: string | null;
  environments: {
    name: 'prod' | 'stg' | 'dev' | 'local';
    app_url: string | null;
    docs_url: string | null;
    api_url: string | null;
  }[];
  clients: { name: string; url: string | null; segment: string | null }[];
  links: { kind: ProfileLinkKind; label: string; url: string }[];
  generated_at: string;
  synced_at: string;
}

/** Daily aggregates as the producer computed them (internal contract `/activity/daily`). */
export interface ActivityDay {
  date: string;
  registered_users: number;
  new_users: number;
  active_users_1d: number;
  active_users_7d: number;
  active_users_30d: number;
  active_accounts_30d: number | null;
}

/** A text the producer publishes in both languages. */
export interface LocalizedText {
  es: string;
  en: string;
}

export interface CatalogValueItem {
  code: string;
  title: LocalizedText;
  description: LocalizedText;
}

export interface CatalogProduct {
  slug: string;
  name: string;
  availability: 'waitlist' | 'beta' | 'open' | 'maintenance';
  waitlist_url: string | null;
  app_url: string;
  docs_url: string;
  support_email: string;
  contact_whatsapp: string | null;
  supported_locales: ('es' | 'en')[];
  tagline: LocalizedText;
  summary: LocalizedText;
  value_proposition: {
    headline: LocalizedText;
    subheadline: LocalizedText;
    differentiators: CatalogValueItem[];
    audiences: CatalogValueItem[];
  };
  announcement: {
    is_active: boolean;
    text: LocalizedText;
    cta_label: LocalizedText | null;
    cta_url: string | null;
  } | null;
  updated_at: string;
}

export interface CatalogFeature {
  code: string;
  category: string;
  status: 'available' | 'beta' | 'coming_soon' | 'deprecated';
  is_highlighted: boolean;
  sort_order: number;
  name: LocalizedText;
  summary: LocalizedText;
  description: LocalizedText;
  docs_path: string | null;
  updated_at: string;
}

export interface CatalogPlan {
  code: string;
  status: 'draft' | 'active' | 'archived';
  is_featured: boolean;
  sort_order: number;
  name: LocalizedText;
  description: LocalizedText;
  badge: LocalizedText | null;
  pricing_mode: 'free' | 'paid' | 'waitlist' | 'custom';
  prices: {
    currency: 'COP' | 'USD';
    interval: 'month' | 'year' | 'one_time';
    amount: string;
    launch_amount: string | null;
  }[];
  limits: {
    key: string;
    value: number | boolean | string | null;
    value_type: 'integer' | 'boolean' | 'string';
    label: LocalizedText;
  }[];
  feature_codes: string[];
  cta_label: LocalizedText;
  updated_at: string;
}

export interface CatalogFaq {
  code: string;
  category: 'pricing' | 'product' | 'privacy' | 'offline' | 'calendar' | 'account';
  surfaces: ('landing' | 'docs')[];
  is_published: boolean;
  sort_order: number;
  question: LocalizedText;
  answer: LocalizedText;
  updated_at: string;
}

export type TechnicalEnvironment = 'prod' | 'stg' | 'dev' | 'local';

export interface TechnicalSurface {
  code: string;
  environment: TechnicalEnvironment;
  kind: 'landing' | 'app' | 'api' | 'api_docs' | 'docs' | 'storybook' | 'admin' | 'other';
  label: string;
  url: string;
  provider: 'vercel' | 'vps' | 'cloudflare' | 'github' | 'other' | null;
  service: string | null;
  internal_port: number | null;
  health_url: string | null;
  repository: string | null;
}

export interface TechnicalRepository {
  code: string;
  name: string;
  role: 'backend' | 'frontend' | 'landing' | 'docs' | 'design_system' | 'infrastructure' | 'other';
  url: string;
  default_branch: string | null;
  description: string | null;
}

export interface TechnicalStackItem {
  code: string;
  layer:
    'backend' | 'frontend' | 'landing' | 'docs' | 'design_system' | 'infrastructure' | 'tooling';
  category:
    | 'language'
    | 'framework'
    | 'library'
    | 'component_library'
    | 'database'
    | 'cache'
    | 'queue'
    | 'hosting'
    | 'ci'
    | 'monitoring'
    | 'analytics'
    | 'email'
    | 'payments'
    | 'design'
    | 'testing'
    | 'other';
  name: string;
  version: string | null;
  url: string | null;
  repository: string | null;
}

/** Producer-owned technical map (mikairo-back ADR 0017), written through `PATCH /products/<id>/technical/`. */
export interface CatalogTechnical {
  commercial_status: string | null;
  in_production: boolean | null;
  launched_on: string | null;
  surfaces: TechnicalSurface[];
  repositories: TechnicalRepository[];
  stack: TechnicalStackItem[];
  updated_at: string | null;
}

export interface ProductCatalog {
  product: CatalogProduct | null;
  features: CatalogFeature[];
  plans: CatalogPlan[];
  faqs: CatalogFaq[];
  technical?: CatalogTechnical | null;
  updated_at: string | null;
  synced_at: string;
}

export interface ProductSnapshot {
  source: string;
  health: SourceHealth;
  accounts: { total: number; active: number; deleted: number } | null;
  activity: ActivityDay | null;
  /** Up to 30 days, oldest first. */
  activity_trend?: ActivityDay[];
  profile?: ProductProfile | null;
  /** Producer-owned catalog (mikairo-back ADR 0016); null until synced or not offered. */
  catalog?: ProductCatalog | null;
  unsupported: string[];
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  product_type: string;
  description: string;
  state: 'active' | 'paused' | 'archived';
  commercial_status: 'live' | 'presale' | 'beta' | 'internal';
  is_public: boolean;
  is_featured: boolean;
  display_order: number;
  public_tagline_es: string;
  public_tagline_en: string;
  public_description_es: string;
  public_description_en: string;
  public_status_label_es: string;
  public_status_label_en: string;
  public_features_heading_es: string;
  public_features_heading_en: string;
  public_features_es: string;
  public_features_en: string;
  public_chips_es: string;
  public_chips_en: string;
  public_note_es: string;
  public_note_en: string;
  public_image: string;
  public_cta_label_es: string;
  public_cta_label_en: string;
  public_url: string;
  docs_url: string;
  /** Absent without the commercial section. */
  client_count?: number;
}

export interface ProductDetail extends Product {
  external_links: ExternalLink[];
  /** Absent without the commercial section. */
  clients?: CommercialRelationship[];
  snapshot: ProductSnapshot | null;
}

export interface Service {
  id: number;
  name: string;
  slug: string;
  description: string;
  scope: string;
  state: 'active' | 'paused' | 'archived';
  is_public: boolean;
  is_primary: boolean;
  display_order: number;
  public_tag_es: string;
  public_tag_en: string;
  public_title_es: string;
  public_title_en: string;
  public_description_es: string;
  public_description_en: string;
  public_features_es: string;
  public_features_en: string;
  public_cta_label_es: string;
  public_cta_label_en: string;
  public_cta_href: string;
  public_cta_secondary_label_es: string;
  public_cta_secondary_label_en: string;
  public_cta_secondary_href: string;
  /** Absent without the commercial section. */
  client_count?: number;
}

export interface ServiceDetail extends Service {
  external_links: ExternalLink[];
  /** Absent without the commercial section. */
  clients?: CommercialRelationship[];
}

export interface Client {
  id: number;
  name: string;
  contact_name: string;
  email: string;
  phone: string;
  notes: string;
  created_at: string;
  relationship_count: number;
  relationships: CommercialRelationship[];
}

export interface Opportunity {
  id: number;
  party_name: string;
  client: number | null;
  client_name: string | null;
  product: number | null;
  product_name: string | null;
  service: number | null;
  service_name: string | null;
  interest_name: string;
  stage: 'new' | 'conversation' | 'proposal' | 'won' | 'lost';
  is_open: boolean;
  amount: string | null;
  currency: string;
  owner: number | null;
  owner_name: string | null;
  expected_close_date: string | null;
  kind: 'new' | 'renewal' | 'upsell';
  contract: number | null;
  next_action: string;
  follow_up_date: string;
  created_at: string;
  updated_at: string;
}

export interface ProposalVersion {
  id: number;
  number: number;
  body: string;
  amount: string | null;
  currency: string;
  notes: string;
  created_by_name: string;
  created_at: string;
}

export type ProposalStatus =
  'draft' | 'pending' | 'approved' | 'sent' | 'accepted' | 'rejected' | 'withdrawn';

export interface Proposal {
  id: number;
  opportunity: number;
  opportunity_name: string;
  client_name: string | null;
  template: number | null;
  title: string;
  status: ProposalStatus;
  valid_until: string | null;
  drafted_by_agent: boolean;
  approved_by_name: string | null;
  approved_at: string | null;
  sent_at: string | null;
  decided_at: string | null;
  created_at: string;
  updated_at: string;
  current: ProposalVersion | null;
  versions: ProposalVersion[];
}

export interface ProposalTemplate {
  id: number;
  name: string;
  body: string;
  active: boolean;
}

export interface Contract {
  id: number;
  client: number;
  client_name: string;
  opportunity: number | null;
  proposal: number | null;
  product: number | null;
  product_name: string | null;
  service: number | null;
  service_name: string | null;
  title: string;
  status: 'draft' | 'active' | 'ended' | 'cancelled';
  start_date: string;
  end_date: string | null;
  renewal_date: string | null;
  auto_renew: boolean;
  notice_days: number;
  value: string;
  currency: string;
  billing: 'one_off' | 'monthly' | 'quarterly' | 'annual';
  notes: string;
  renewal_due: boolean;
}

export interface Demo {
  id: number;
  opportunity: number;
  opportunity_name: string;
  scheduled_at: string;
  attendees: string;
  outcome: 'scheduled' | 'done' | 'no_show' | 'cancelled';
  notes: string;
}

export interface CommercialSummary {
  pipeline: {
    open: number;
    by_stage: Record<string, number>;
    value: Record<string, string>;
    by_kind: Record<string, number>;
  };
  conversion_90d: { won: number; lost: number; rate: number | null };
  won_90d_by_kind: Record<string, number>;
  proposals: Record<string, number>;
  contracts: {
    active: number;
    value: Record<string, string>;
    renewals_60d: {
      id: number;
      title: string;
      client: string;
      renewal_date: string;
      value: string;
      currency: string;
    }[];
  };
  demos_upcoming: number;
}

export interface ClientProject {
  id: number;
  name: string;
  client: number;
  client_name: string;
  opportunity: number | null;
  contract: number | null;
  product: number | null;
  product_name: string | null;
  service: number | null;
  service_name: string | null;
  status: 'planning' | 'active' | 'on_hold' | 'done' | 'cancelled';
  description: string;
  requirements: string;
  start_date: string | null;
  target_date: string | null;
  sprint_length_days: number;
  budget: string | null;
  currency: string;
  estimated_hours: string | null;
  hourly_cost: string | null;
  repository_names: string[];
  active_sprint: number | null;
}

export interface ProjectFigures {
  estimated_hours: string;
  story_estimate_hours: string;
  actual_hours: string;
  hours_cost: string | null;
  ai_cost_usd: string;
  budget: string | null;
  currency: string;
  points_total: number;
  points_done: number;
  velocity: number[];
  deliverables: Record<string, number>;
  milestones_reached: number;
  milestones_total: number;
}

export type ProjectRole =
  'product_owner' | 'scrum_master' | 'developer' | 'qa' | 'appsec' | 'designer' | 'stakeholder';

export interface ProjectMember {
  id: number;
  project: number;
  user: number;
  name: string;
  is_agent: boolean;
  role: ProjectRole;
}

export interface Story {
  id: number;
  project: number;
  task: number;
  title: string;
  description: string;
  status: string;
  assignee: number | null;
  assignee_name: string | null;
  sprint: number | null;
  acceptance_criteria: string[];
  points: number | null;
  estimate_hours: string | null;
  actual_hours: string | null;
  rank: number;
  written_by_agent: boolean;
}

export interface Sprint {
  id: number;
  project: number;
  number: number;
  goal: string;
  start_date: string;
  end_date: string;
  status: 'planned' | 'active' | 'review' | 'closed';
  review_notes: string;
  went_well: string;
  to_improve: string;
  action_items: string;
  closed_at: string | null;
  points_planned: number;
  points_done: number;
  report: number | null;
}

export interface SprintBoard {
  todo: Story[];
  in_progress: Story[];
  blocked: Story[];
  done: Story[];
}

export interface SprintReport {
  id: number;
  sprint: number;
  sprint_number: number;
  project: number;
  body: string;
  status: 'draft' | 'approved' | 'sent';
  written_by_agent: boolean;
  approved_by_name: string | null;
  approved_at: string | null;
  sent_at: string | null;
}

export interface Deliverable {
  id: number;
  project: number;
  title: string;
  due_date: string | null;
  status: 'pending' | 'delivered' | 'accepted';
  url: string;
  delivered_at: string | null;
}

export interface Milestone {
  id: number;
  project: number;
  title: string;
  date: string;
  reached: boolean;
}

export interface MoneyTotals {
  cop: string;
  by_currency: Record<string, string>;
  unconverted: string[];
}

export interface FinanceOverview {
  month: string;
  income: { invoices: MoneyTotals; subscriptions: MoneyTotals; cop: string };
  costs: { expenses: MoneyTotals; operating: MoneyTotals; cop: string };
  net_cop: string;
  receivable: MoneyTotals;
  overdue: MoneyTotals;
  expenses_waiting_approval: number;
  usd_rate: string | null;
}

export interface CashFlowMonth {
  month: string;
  in_cop: string;
  out_cop: string;
  net_cop: string;
}

export interface SubscriptionRevenue {
  month: string;
  products: {
    product: string;
    product_id: number | null;
    active_subscriptions: number;
    unpriced_subscriptions: number;
    mrr: MoneyTotals;
    arr_cop: string;
    collected: MoneyTotals;
    churned: number;
    churn_rate: number | null;
  }[];
}

export interface Profitability {
  month: string;
  products: {
    product: string;
    product_id: number;
    revenue: MoneyTotals;
    cost: MoneyTotals;
    margin_cop: string;
  }[];
  projects: {
    project: string;
    project_id: number;
    client: string;
    status: string;
    budget: MoneyTotals;
    invoiced: MoneyTotals;
    collected: MoneyTotals;
    cost: MoneyTotals;
    margin_cop: string;
    hours: { estimated: string; actual: string };
    ai_cost_usd: string;
  }[];
}

export interface Invoice {
  id: number;
  number: string;
  client: number;
  client_name: string;
  project: number | null;
  project_name: string | null;
  contract: number | null;
  product: number | null;
  concept: string;
  issue_date: string;
  due_date: string;
  amount: string;
  currency: string;
  status: 'draft' | 'issued' | 'paid' | 'void';
  paid_on: string | null;
  overdue: boolean;
  notes: string;
}

export type ExpenseCategory =
  | 'infrastructure'
  | 'software'
  | 'ai'
  | 'payroll'
  | 'contractors'
  | 'marketing'
  | 'taxes'
  | 'office'
  | 'other';

export interface Expense {
  id: number;
  date: string;
  description: string;
  category: ExpenseCategory;
  provider: string;
  amount: string;
  currency: string;
  product: number | null;
  product_name: string | null;
  project: number | null;
  project_name: string | null;
  status: 'requested' | 'approved' | 'paid' | 'rejected';
  requested_by_name: string | null;
  approved_by_name: string | null;
  approved_at: string | null;
  paid_on: string | null;
  notes: string;
}

export interface ExchangeRate {
  id: number;
  date: string;
  currency: string;
  cop_per_unit: string;
  source: string;
}

export interface FinanceReport {
  id: number;
  month: string;
  body: string;
  anomalies: string[];
  written_by_agent: boolean;
  created_at: string;
}

export interface ToolLink {
  id: number;
  name: string;
  url: string;
  purpose: string;
  product: number | null;
  product_name: string | null;
}

export interface ProcessStep {
  id?: number;
  position: number;
  content: string;
  requires_confirmation: boolean;
}

export interface ProcessGuide {
  id: number;
  title: string;
  when_to_use: string;
  related_links: string;
  steps: ProcessStep[];
}

export interface DashboardPayload {
  kpis: {
    active_products: number;
    active_services: number;
    total_clients: number;
    open_opportunities: number;
    today_followups: number;
    overdue_followups: number;
    public_products: number;
    public_services: number;
  };
  active_products: Product[];
  active_services: Service[];
  today_followups: Opportunity[];
  overdue_followups: Opportunity[];
}

export interface PublicCatalogOverview {
  endpoints: {
    landing: string;
    products: string;
    services: string;
  };
  published_products: Product[];
  internal_products: Product[];
  published_services: Service[];
  internal_services: Service[];
}

export interface IntegrationSourceSummary {
  id: number;
  slug: string;
  name: string;
  product_id: number | null;
  enabled: boolean;
  health: SourceHealth;
  circuit_open: boolean;
  drift: number | null;
  last_success: { kind: string; label: string; started_at: string | null }[];
  last_failure: { kind: string; started_at: string; error_code: string } | null;
  metrics: { metric: string; date: string; value: string; currency: string }[];
}

export interface SyncRunSummary {
  id: number;
  source_slug: string;
  kind: string;
  status: string;
  started_at: string;
  finished_at: string | null;
  records_synced: number | null;
  drift_count: number | null;
}

export interface IntegrationsOverview {
  sources: IntegrationSourceSummary[];
  runs: SyncRunSummary[];
}

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface Approval {
  id: number;
  resource: string;
  action: 'create' | 'update' | 'delete';
  object_id: number | null;
  object_label: string;
  product: number | null;
  product_name: string | null;
  /** Proposed data, as sent with the request. */
  payload: Record<string, unknown>;
  /** The record as it was when the change was requested; null for a creation. */
  before: Record<string, unknown> | null;
  requested_by: number;
  requested_by_name: string | null;
  status: ApprovalStatus;
  decided_by: number | null;
  decided_by_name: string | null;
  decided_at: string | null;
  decision_note: string;
  applied_object_id: number | null;
  created_at: string;
}

export interface Grants {
  role: InvitableRole;
  products: number[];
  sections: Section[];
  can_request_changes: boolean;
}

export interface Invitation extends Grants {
  id: number;
  email: string;
  state: 'pending' | 'accepted' | 'revoked' | 'expired';
  expires_at: string;
  created_at: string;
  created_by_name: string;
  accepted_user: number | null;
}

/** Returned once, when the owner creates the invitation. */
export interface IssuedInvitation extends Invitation {
  invite_url: string;
  qr_svg: string;
}

export interface Person {
  id: number;
  kind: PrincipalKind;
  email: string;
  /** Collaborators: initial of the first name plus the first surname; the email is it on the company domain. */
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: RoleName;
  status: AccountStatus;
  /** null for owners, who see every product. */
  products: number[] | null;
  sections: Section[] | null;
  can_request_changes: boolean;
  departments: string[];
  job_title: string;
  mfa_enrolled: boolean;
  last_login: string | null;
  date_joined: string;
}

export type ChangeAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'request'
  | 'approve'
  | 'reject'
  | 'invite'
  | 'revoke'
  | 'accept'
  | 'suspend'
  | 'reactivate'
  | 'export';

export interface ChangeRecord {
  id: number;
  created_at: string;
  actor: number | null;
  actor_label: string;
  actor_kind: PrincipalKind;
  action: ChangeAction;
  object_type: string;
  object_id: number | null;
  object_label: string;
  product: number | null;
  product_name: string | null;
  /** Only the fields that changed; a side is null on creation or deletion. */
  changes: Record<string, { before: unknown; after: unknown }>;
  approval: number | null;
  note: string;
}

export interface AgentToken {
  id: number;
  label: string;
  /** First characters of the token, to tell tokens apart. */
  prefix: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

/** Returned once, when the owner issues the token. */
export interface IssuedAgentToken extends AgentToken {
  token: string;
}

export type AgentRuntime = 'external' | 'github' | 'worker';

/** The administrable specification of an agent (roadmap "Agent specification"). */
export interface AgentSpec {
  department: string;
  runtime: AgentRuntime;
  capability: string;
  autonomy_level: number;
  objectives: string;
  instructions: string;
  knowledge_sources: string[];
  tools: string[];
  approval_rules: string[];
  model: string;
  budget_per_run_usd: string | null;
  budget_per_month_usd: string | null;
  daily_run_limit: number | null;
  github_repository: string;
  github_workflow: string;
  github_label: string;
}

export interface AgentIndicators {
  runs: number;
  succeeded: number;
  failed: number;
  success_rate: number | null;
  month_runs: number;
  month_cost_usd: string;
  total_cost_usd: string;
  avg_duration_ms: number | null;
  open_tasks: number;
}

export interface Agent extends Grants, AgentSpec {
  id: number;
  user: number;
  name: string;
  description: string;
  status: AccountStatus;
  tokens: AgentToken[];
  created_at: string;
  paused: boolean;
  paused_at: string | null;
  indicators: AgentIndicators;
}

export type IntegrationKind =
  'product' | 'github' | 'vercel' | 'cloudflare' | 'hostinger' | 'anthropic' | 'email' | 'other';
export type IntegrationHealth = 'unknown' | 'ok' | 'degraded' | 'down' | 'unconfigured';

export interface HubIntegration {
  id: number;
  name: string;
  kind: IntegrationKind;
  product: number | null;
  product_name: string | null;
  product_source: number | null;
  scopes: string[];
  credential_ref: string;
  enabled: boolean;
  health: IntegrationHealth;
  health_detail: string;
  last_checked_at: string | null;
  rate_limit_remaining: number | null;
  rate_limit_reset_at: string | null;
  notes: string;
  created_at: string;
}

export interface IntegrationActivity {
  id: number;
  action: string;
  ok: boolean;
  detail: string;
  created_at: string;
}

export type AlertSeverity = 'critical' | 'high' | 'medium' | 'low' | 'unknown';

export interface SecurityAlert {
  id: number;
  repository: number;
  repository_name: string;
  product: number | null;
  kind: 'dependabot' | 'code_scanning' | 'secret_scanning';
  number: number;
  severity: AlertSeverity;
  summary: string;
  url: string;
  opened_at: string;
}

export interface Repository {
  id: number;
  full_name: string;
  html_url: string;
  default_branch: string;
  private: boolean;
  archived: boolean;
  product: number | null;
  product_name: string | null;
  open_pr_count: number;
  open_issue_count: number;
  ci_status: 'success' | 'failure' | 'pending' | 'unknown';
  ci_branch: string;
  latest_release: string;
  latest_release_at: string | null;
  synced_at: string | null;
  alert_counts: Partial<Record<AlertSeverity, number>>;
}

export interface RepositoryDetail extends Repository {
  pull_requests: {
    id: number;
    number: number;
    title: string;
    author: string;
    url: string;
    draft: boolean;
    base: string;
    opened_at: string;
    updated_at: string;
  }[];
  alerts: SecurityAlert[];
  dependencies: { name: string; version: string; dev: boolean }[];
}

export interface HandbookArticleSummary {
  id: number;
  slug: string;
  title_en: string;
  title_es: string;
  summary_en: string;
  summary_es: string;
  module: string;
  position: number;
}

export interface HandbookSection {
  id: number;
  slug: string;
  title_en: string;
  title_es: string;
  position: number;
  articles: HandbookArticleSummary[];
}

export interface HandbookArticle extends HandbookArticleSummary {
  section: number;
  body_en: string;
  body_es: string;
  updated_at: string;
}

export type TaskStatus =
  'todo' | 'in_progress' | 'blocked' | 'queued' | 'running' | 'done' | 'failed' | 'cancelled';
export type ObjectiveStatus = 'draft' | 'proposed' | 'approved' | 'running' | 'done' | 'cancelled';
export type RunStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
export type RunSource = 'queue' | 'github' | 'worker';

export interface Evidence {
  label: string;
  url: string;
}

export interface TaskPermissions {
  edit: boolean;
  start: boolean;
  block: boolean;
  complete: boolean;
  cancel: boolean;
  retry: boolean;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  objective: number | null;
  objective_title: string | null;
  department: string;
  product: number | null;
  product_name: string | null;
  assignee: number | null;
  assignee_name: string | null;
  assignee_kind: PrincipalKind | null;
  priority: string;
  status: TaskStatus;
  due_date: string | null;
  depends_on: number[];
  dependencies: { id: number; title: string; status: TaskStatus }[];
  evidence: Evidence[];
  automated: boolean;
  action: string;
  params: Record<string, unknown>;
  result: unknown;
  max_attempts: number;
  attempts: number;
  next_attempt_at: string | null;
  schedule: number | null;
  trigger: number | null;
  event: number | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  completed_by_name: string | null;
  external_ref: string;
  can: TaskPermissions;
}

export interface Run {
  id: number;
  task: number | null;
  task_title: string;
  agent: number | null;
  agent_name: string | null;
  source: RunSource;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cost_usd: string;
  external_id: string;
  url: string;
  evidence: Evidence[];
  logs: string;
  interventions: { by: string; at: string; text: string }[];
  cancel_requested: boolean;
  attempt: number;
  action: string;
  status: RunStatus;
  started_at: string;
  finished_at: string | null;
  duration_ms: number | null;
  output: unknown;
  error: string;
}

export interface TaskHistoryEntry {
  id: number;
  created_at: string;
  actor_label: string;
  actor_kind: PrincipalKind;
  action: ChangeAction;
  changes: Record<string, { before: unknown; after: unknown }>;
  note: string;
}

export interface TaskDetail extends Task {
  runs: Run[];
  history: TaskHistoryEntry[];
}

export interface Objective {
  id: number;
  title: string;
  description: string;
  status: ObjectiveStatus;
  product: number | null;
  product_name: string | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  task_total: number;
  task_done: number;
  plan: ObjectivePlan | null;
  plan_run: number | null;
  report: string;
}

export interface ObjectivePlan {
  summary: string;
  tasks: {
    key: string;
    title: string;
    description: string;
    department: string;
    agent: string | null;
    acceptance_criteria: string[];
    depends_on: string[];
  }[];
}

export interface Briefing {
  id: number;
  date: string;
  summary: string;
  facts: Record<string, unknown>;
  emailed_to: string[];
  written_by_agent: boolean;
  created_at: string;
}

export interface KnowledgeSource {
  repository: string;
  kind: 'docs' | 'standards' | 'guide';
  documents: number;
  indexed_at: string;
}

export interface KnowledgeHit {
  repository: string;
  path: string;
  kind: string;
  title: string;
  snippet: string;
}

/** The task a schedule or a trigger creates. */
export interface TaskTemplate {
  task_title: string;
  task_description: string;
  department: string;
  product: number | null;
  assignee: number | null;
  priority: string;
  action: string;
  params: Record<string, unknown>;
  max_attempts: number;
}

export interface Schedule extends TaskTemplate {
  id: number;
  name: string;
  cron: string;
  enabled: boolean;
  next_run_at: string | null;
  last_run_at: string | null;
  created_at: string;
  product_name: string | null;
  assignee_name: string | null;
}

export interface Trigger extends TaskTemplate {
  id: number;
  name: string;
  event_name: string;
  product_filter: number | null;
  product_filter_name: string | null;
  enabled: boolean;
  last_fired_at: string | null;
  created_at: string;
  product_name: string | null;
  assignee_name: string | null;
}

export interface BusEvent {
  id: number;
  name: string;
  source: string;
  payload: Record<string, unknown>;
  product: number | null;
  product_name: string | null;
  actor_name: string | null;
  object_type: string;
  object_id: number | null;
  created_at: string;
  dispatched_at: string | null;
  task_count: number;
}

export interface WorkCatalog {
  events: { name: string; description: string }[];
  actions: {
    name: string;
    label: string;
    description: string;
    params: { name: string; kind: 'product' | 'int' | 'str'; label: string; required: boolean }[];
  }[];
  departments: { value: string; label: string }[];
  priorities: { value: string; label: string }[];
  assignees: { id: number; name: string; kind: PrincipalKind }[];
}

export interface OfficeDepartment {
  key: string;
  label: string;
  agents: { id: number; name: string; paused: boolean; working: boolean; autonomy_level: number }[];
  people: { id: number; name: string }[];
  tasks_in_progress: number;
  tasks_open: number;
  completed_today: number;
}

export interface FeedItem {
  id: string;
  kind: 'event' | 'run';
  name: string;
  at: string;
  actor: string | null;
  product: string | null;
  payload: Record<string, unknown>;
}

export interface OfficeOverview {
  generated_at: string;
  agents_paused: boolean;
  counters: {
    active_agents: number;
    tasks_in_progress: number;
    completed_today: number;
    pending_approvals: number;
  };
  active_runs: Run[];
  departments: OfficeDepartment[];
  feed: FeedItem[];
}

export type FloorAgentState = 'idle' | 'queued' | 'working' | 'paused';

export interface FloorAgent {
  id: number;
  name: string;
  job_title: string;
  avatar: string;
  department: string;
  runtime: string;
  hands_off_to: number | null;
  default_repository: string;
  state: FloorAgentState;
  run: {
    id: number;
    title: string;
    url: string;
    status: string;
    started_at: string;
    repository?: string;
  } | null;
}

export type AgentMessageKind =
  | 'text'
  | 'accepted'
  | 'started'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'pr_opened'
  | 'pr_merged'
  | 'handed_off'
  | 'undelivered';

export interface AgentMessage {
  id: number;
  agent: number;
  agent_name: string;
  direction: 'to_agent' | 'from_agent';
  kind: AgentMessageKind;
  text: string;
  params: Record<string, string | number | null>;
  author: string | null;
  task: number | null;
  run: number | null;
  url: string;
  created_at: string;
}

export interface OfficeFloor {
  generated_at: string;
  agents_paused: boolean;
  agents: FloorAgent[];
  messages: AgentMessage[];
  repositories: string[];
}

export interface ExecutiveSummary {
  products: { active: number; total: number };
  work: {
    objectives_running: number;
    tasks_open: number;
    tasks_failed: number;
    runs_active: number;
  };
  alerts: {
    security: Partial<Record<AlertSeverity, number>>;
    operations?: Partial<Record<string, number>>;
  };
  decisions: { approvals: number; plans: number };
}

export interface CompanyProfile {
  name: string;
  legal_name: string;
  tax_id: string;
  country: string;
  default_currency: string;
  website: string;
  ai_budget_per_month_usd?: string | null;
  updated_at: string;
}

export type ResourceStatus = 'unknown' | 'up' | 'degraded' | 'down';

export interface InfraResource {
  id: number;
  product: number | null;
  product_name: string | null;
  environment: string;
  kind: string;
  provider: string;
  name: string;
  url: string;
  identifier: string;
  monitored: boolean;
  notes: string;
  status: ResourceStatus;
  status_detail: string;
  response_ms: number | null;
  checked_at: string | null;
  certificate_expires_at: string | null;
  domain_expires_at: string | null;
  created_at: string;
}

export interface OpsAlert {
  id: number;
  key: string;
  kind: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  detail: string;
  product: number | null;
  product_name: string | null;
  resource: number | null;
  resource_name: string | null;
  task: number | null;
  opened_at: string;
  resolved_at: string | null;
}

export interface ChecklistRow {
  id: number | null;
  product: number;
  key: string;
  label: string;
  status: 'unknown' | 'pass' | 'fail';
  evidence_url: string;
  notes: string;
  checked_at: string | null;
  checked_by_name: string | null;
}

export interface Incident {
  id: number;
  product: number | null;
  product_name: string | null;
  title: string;
  severity: 'sev1' | 'sev2' | 'sev3';
  status: 'open' | 'mitigated' | 'resolved';
  summary: string;
  responsible: number | null;
  responsible_name: string | null;
  impact: string;
  root_cause: string;
  follow_up: string;
  postmortem_url: string;
  started_at: string;
  mitigated_at: string | null;
  resolved_at: string | null;
}

export interface CredentialRecord {
  id: number;
  name: string;
  location: string;
  scope: string;
  owner: number | null;
  owner_name: string | null;
  product: number | null;
  product_name: string | null;
  rotated_at: string | null;
  rotate_every_days: number;
  rotation_due: string | null;
}

export interface DesignSystemRecord {
  id: number;
  name: string;
  kind: 'design' | 'standards';
  package: string;
  repository: string;
  docs_url: string;
  latest_version: string;
  released_at: string | null;
  checked_at: string | null;
  consumers: { repository: string; product: string | null; version: string; behind: boolean }[];
}

export interface SubscriptionRecord {
  id: number;
  provider: string;
  service: string;
  product: number | null;
  product_name: string | null;
  category: string;
  amount: string;
  currency: string;
  period: 'monthly' | 'yearly' | 'usage';
  renewal_date: string | null;
  active: boolean;
  notes: string;
}

export interface CostSummary {
  month: string;
  subscriptions_monthly: Record<string, string>;
  by_category: Record<string, Record<string, string>>;
  by_product: Record<string, Record<string, string>>;
  ai_cost_usd: string;
  ai_by_agent: { agent: string; runs: number; cost_usd: string }[];
}

export interface EngineeringRow {
  id: number;
  repository: string;
  url: string;
  product: string | null;
  product_id: number | null;
  open_prs: number;
  ci_status: Repository['ci_status'];
  ci_branch: string;
  latest_release: string;
  packages: { name: string; kind: string; version: string; latest: string; behind: boolean }[];
}

export interface ProductPlatform {
  resources: InfraResource[];
  alerts: OpsAlert[];
  repositories: Repository[];
  security_alerts: SecurityAlert[];
  incidents: Incident[];
  subscriptions: SubscriptionRecord[];
}

// Phase 3: engineering, infrastructure and DevOps, security and compliance, design, governance.

export type Severity = 'critical' | 'high' | 'medium' | 'low';

export interface EngineeringHistoryRow {
  id: number;
  repository: string;
  url: string;
  product: string | null;
  ci_status: Repository['ci_status'];
  latest_release: { tag: string; at: string; url: string } | null;
  environments: Record<string, { status: string; ref: string; at: string; url: string }>;
  tests: { date: string; passed: number; failed: number; failing: string[] }[];
  standards: { passed: number; failed: number };
  open_debt: number;
}

export interface ReleaseRecord {
  id: number;
  repository: number;
  repository_name: string;
  tag: string;
  name: string;
  url: string;
  prerelease: boolean;
  notes: string;
  published_at: string;
}

export interface DeploymentRecord {
  id: number;
  repository: number;
  repository_name: string;
  environment: string;
  ref: string;
  sha: string;
  creator: string;
  status: 'queued' | 'in_progress' | 'success' | 'failure' | 'error' | 'inactive' | 'unknown';
  url: string;
  created_at: string;
  updated_at: string;
}

export interface TechDebtItem {
  id: number;
  product: number | null;
  product_name: string | null;
  repository: number | null;
  repository_name: string | null;
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  effort: 's' | 'm' | 'l';
  status: 'open' | 'planned' | 'resolved' | 'wont_fix';
  task: number | null;
  task_status: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface StandardsRule {
  id: number;
  name: string;
  kind: 'file' | 'same_as' | 'package';
  path: string;
  reference_repository: string;
  package: string;
  repositories: string[];
  active: boolean;
}

export interface StandardsResult {
  id: number;
  repository: number;
  repository_name: string;
  rule: number;
  rule_name: string;
  passed: boolean;
  detail: string;
  checked_at: string;
}

export interface ArchitectureProposal {
  id: number;
  objective: number | null;
  objective_title: string | null;
  product: number | null;
  product_name: string | null;
  title: string;
  request: string;
  context: string;
  proposal: string;
  decision: string;
  alternatives: string[];
  consequences: string;
  status: 'requested' | 'draft' | 'accepted' | 'rejected';
  adr_number: number | null;
  adr: string;
  written_by_agent: boolean;
  decided_by_name: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface Availability {
  day: number | null;
  week: number | null;
  month: number | null;
  avg_ms_week: number | null;
  p95_ms_week: number | null;
  checks_month: number;
}

export interface AvailabilityRow {
  id: number;
  name: string;
  product: string | null;
  environment: string;
  kind: string;
  status: 'unknown' | 'up' | 'degraded' | 'down';
  availability: Availability | null;
  backup: {
    every_hours: number | null;
    last_backup_at: string | null;
    backup_ok: boolean | null;
    last_drill: { at: string; outcome: 'passed' | 'failed' } | null;
    drill_due: string | null;
  } | null;
}

export interface RestoreDrill {
  id: number;
  resource: number;
  resource_name: string;
  performed_at: string;
  outcome: 'passed' | 'failed';
  duration_minutes: number | null;
  evidence_url: string;
  notes: string;
  performed_by_name: string | null;
}

export interface ObservabilityLink {
  id: number;
  product: number | null;
  product_name: string | null;
  resource: number | null;
  resource_name: string | null;
  kind: 'logs' | 'metrics' | 'traces' | 'errors' | 'status' | 'dashboard';
  label: string;
  url: string;
}

export interface DeployWorkflow {
  id: number;
  repository: number;
  repository_name: string;
  name: string;
  workflow_file: string;
  kind: 'deploy' | 'rollback';
  environment: 'production' | 'staging' | 'development' | 'shared';
  default_ref: string;
  inputs: Record<string, string>;
  active: boolean;
}

export interface DeployRequest {
  id: number;
  workflow: number;
  workflow_name: string;
  repository_name: string;
  environment: DeployWorkflow['environment'];
  kind: DeployWorkflow['kind'];
  ref: string;
  reason: string;
  status: 'pending' | 'approved' | 'dispatched' | 'rejected' | 'failed';
  requested_by_name: string | null;
  approved_by_name: string | null;
  approved_at: string | null;
  task: number | null;
  dispatched_at: string | null;
  error: string;
  created_at: string;
}

export interface IncidentEvent {
  id: number;
  at: string;
  kind: 'status' | 'note' | 'action';
  text: string;
  author_name: string | null;
}

export interface SecurityOverview {
  open_vulnerabilities: Partial<Record<Severity, number>>;
  overdue_vulnerabilities: number;
  open_audits: number;
  policy_violations: number;
  open_access_review: number | null;
  last_access_review: string | null;
  rotations_in_progress: number;
  compliance_alerts: number;
  personal_data_records: number;
}

export interface SecurityPolicy {
  critical_days: number;
  high_days: number;
  medium_days: number;
  low_days: number;
  access_review_every_days: number;
  updated_at: string;
}

export interface Vulnerability {
  id: number;
  source: 'github' | 'audit' | 'manual';
  audit: number | null;
  product: number | null;
  product_name: string | null;
  repository: number | null;
  repository_name: string | null;
  title: string;
  detail: string;
  url: string;
  severity: Severity;
  status: 'open' | 'in_progress' | 'fixed' | 'accepted' | 'false_positive';
  owner: number | null;
  owner_name: string | null;
  due_on: string;
  overdue: boolean;
  task: number | null;
  resolution: string;
  opened_at: string;
  closed_at: string | null;
}

export interface SecurityAuditRecord {
  id: number;
  kind: 'sast' | 'dast' | 'review';
  product: number | null;
  product_name: string | null;
  repository: number | null;
  repository_name: string | null;
  target_url: string;
  scope: string;
  status: 'requested' | 'completed' | 'cancelled';
  task: number | null;
  issue_url: string;
  summary: string;
  report_url: string;
  findings: number;
  requested_by_name: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface DependencyRule {
  id: number;
  package: string;
  kind: 'banned' | 'minimum';
  minimum_version: string;
  reason: string;
  active: boolean;
}

export interface PolicyViolation {
  rule: number;
  package: string;
  kind: DependencyRule['kind'];
  minimum_version: string;
  reason: string;
  repository: string;
  repository_id: number;
  version: string;
}

export interface AccessReviewItem {
  id: number;
  subject: 'person' | 'agent' | 'integration';
  subject_id: number;
  label: string;
  access: string;
  last_seen_at: string | null;
  decision: 'pending' | 'keep' | 'revoke';
  note: string;
}

export interface AccessReview {
  id: number;
  status: 'open' | 'completed';
  started_by_name: string | null;
  started_at: string;
  completed_at: string | null;
  pending: number;
  items: AccessReviewItem[];
}

export interface SecretRotation {
  id: number;
  credential: number;
  credential_name: string;
  status: 'open' | 'done';
  task: number | null;
  note: string;
  requested_by_name: string | null;
  requested_at: string;
  completed_by_name: string | null;
  completed_at: string | null;
}

export interface PersonalDataRecord {
  id: number;
  product: number | null;
  product_name: string | null;
  name: string;
  data_subjects: string;
  data_fields: string;
  purpose: string;
  legal_basis: 'consent' | 'contract' | 'legal_obligation' | 'legitimate_interest';
  retention_days: number | null;
  storage: string;
  processors: string;
  sensitive: boolean;
  reviewed_on: string | null;
}

export interface LegalNotice {
  id: number;
  product: number | null;
  product_name: string | null;
  kind: 'privacy' | 'terms' | 'cookies' | 'dpa' | 'other';
  title: string;
  url: string;
  version: string;
  published_on: string | null;
  reviewed_on: string | null;
  review_every_days: number;
  review_due: string | null;
}

export interface DesignReleaseRecord {
  id: number;
  design_system: number;
  design_system_name: string;
  version: string;
  url: string;
  notes: string;
  released_at: string;
}

export interface DesignCatalogRow {
  id: number;
  name: string;
  kind: 'design' | 'standards';
  package: string;
  docs_url: string;
  latest_version: string;
  released_at: string | null;
  releases: DesignReleaseRecord[];
  token_changes: number;
  breaking_changes: number;
  consumers: { repository: string; product: string | null; version: string; behind: boolean }[];
}

export interface TokenChange {
  id: number;
  design_system: number;
  design_system_name: string;
  release: number | null;
  release_version: string | null;
  token: string;
  kind: 'added' | 'changed' | 'removed';
  before: string;
  after: string;
  note: string;
  breaking: boolean;
  created_at: string;
}

export interface DesignReview {
  id: number;
  product: number | null;
  product_name: string | null;
  objective: number | null;
  objective_title: string | null;
  kind: 'ui' | 'accessibility' | 'requirements';
  title: string;
  request: string;
  url: string;
  status: 'requested' | 'draft' | 'approved';
  summary: string;
  findings: { severity: Severity; title: string; detail: string; guideline: string }[];
  requirements: { title: string; detail: string; acceptance_criteria: string[] }[];
  written_by_agent: boolean;
  approved_by_name: string | null;
  approved_at: string | null;
  created_at: string;
}

export interface BrandAsset {
  id: number;
  product: number | null;
  product_name: string | null;
  kind: 'logo' | 'icon' | 'palette' | 'typography' | 'guideline' | 'template' | 'other';
  name: string;
  url: string;
  version: string;
  notes: string;
  updated_at: string;
}

export interface IntegrationCatalogRow {
  id: number;
  name: string;
  kind: string;
  product: string | null;
  enabled: boolean;
  scopes: string[];
  health: string;
  health_detail: string;
  last_checked_at: string | null;
  rate_limit_remaining: number | null;
  rate_limit_reset_at: string | null;
  consumption: { limit: string | null; used: string; unit: string; share: number | null };
  credential: {
    name: string;
    location: string;
    rotated_at: string | null;
    rotation_due: string | null;
    overdue: boolean;
  } | null;
  credential_ref: string;
}

// Phase 4: product management, executive direction, business knowledge.

export interface RoadmapItem {
  id: number;
  product: number;
  product_name: string;
  title: string;
  description: string;
  status: 'idea' | 'planned' | 'in_progress' | 'released' | 'dropped';
  horizon: 'now' | 'next' | 'later';
  target_quarter: string;
  feature_key: string;
  objective: number | null;
  objective_title: string | null;
  release: number | null;
  release_tag: string | null;
  position: number;
  created_at: string;
  released_at: string | null;
}

export interface ProductUsers {
  date: string;
  registered: number;
  active_30d: number;
  inactive_30d: number;
  dau: number;
  wau: number;
  mau: number;
  new: number;
  stickiness: number | null;
  active_share: number | null;
}

export interface ProductAccounts {
  total: number;
  active: number;
  inactive: number;
  canceled_subscriptions: number;
  by_plan: Record<string, number>;
}

export interface ProductIntelligence {
  product: number;
  name: string;
  source: string | null;
  plans: number | null;
  features: number | null;
  roadmap: Partial<Record<RoadmapItem['status'], number>>;
  versions: {
    releases: Record<string, { tag: string; at: string; url: string }>;
    environments: {
      repository: string;
      environment: string;
      ref: string;
      status: string;
      at: string;
    }[];
  };
  users: ProductUsers | null;
  accounts: ProductAccounts | null;
  feature_adoption: {
    key: string;
    active_accounts_30d: number | null;
    events_1d: number | null;
    adoption: number | null;
  }[];
  retention: { month: string; accounts: number; retained: number; rate: number | null }[];
  trend: { date: string; dau: number; wau: number; mau: number; new: number; registered: number }[];
}

export type ProductPortfolioRow = Pick<
  ProductIntelligence,
  'product' | 'name' | 'source' | 'plans' | 'features' | 'roadmap' | 'users' | 'accounts'
>;

export interface KPIRecord {
  id: number;
  key: string;
  name: string;
  description: string;
  metric: string;
  product: number | null;
  product_name: string | null;
  objective: number | null;
  objective_title: string | null;
  unit: 'cop' | 'usd' | 'percent' | 'count';
  direction: 'higher' | 'lower';
  target: string | null;
  active: boolean;
  position: number;
}

export interface MetricDefinition {
  key: string;
  label: string;
  unit: KPIRecord['unit'];
  product_scoped: boolean;
}

export interface KPIRow {
  id: number;
  key: string;
  name: string;
  unit: KPIRecord['unit'];
  direction: KPIRecord['direction'];
  product: string | null;
  target: string | null;
  value: string | null;
  status: 'on_track' | 'off_track' | 'no_target' | 'unknown';
  history: { period: string; value: string }[];
}

export interface ExecutiveDashboard {
  month: string;
  kpis: KPIRow[];
  finance: {
    income_cop: string;
    costs_cop: string;
    net_cop: string;
    receivable_cop: string;
    overdue_cop: string;
  };
  profitability: { product: string; margin_cop: string }[];
  products: {
    product: number;
    name: string;
    uptime_month: number | null;
    resources_down: number;
    open_vulnerabilities: number;
    failing_ci: number;
    repositories: number;
    open_incidents: number;
    active_users_30d: number | null;
  }[];
  alerts: Record<string, Record<string, number>>;
  decisions: { to_decide: number; to_review: number; approvals: number; plans: number };
}

export interface ExecutiveDecision {
  id: number;
  title: string;
  context: string;
  decision: string;
  status: 'proposed' | 'decided' | 'reversed';
  objective: number | null;
  objective_title: string | null;
  product: number | null;
  product_name: string | null;
  kpi: number | null;
  kpi_name: string | null;
  review_on: string | null;
  decided_by_name: string | null;
  decided_at: string | null;
  created_at: string;
}

export type KnowledgeKind =
  | 'documentation'
  | 'standards'
  | 'guide'
  | 'procedure'
  | 'policy'
  | 'adr'
  | 'manual'
  | 'context'
  | 'handbook';

export interface KnowledgeEntry {
  id: number;
  ref: string;
  source: 'github' | 'handbook' | 'process' | 'adr' | 'manual';
  kind: KnowledgeKind;
  title: string;
  url: string;
  content?: string;
  product: number | null;
  product_name: string | null;
  owner: number | null;
  owner_name: string | null;
  source_updated_at: string | null;
  reviewed_at: string | null;
  review_every_days: number;
  review_due: string | null;
  indexed_at: string;
}

export interface KnowledgePassage {
  entry: number;
  title: string;
  kind: KnowledgeKind;
  url: string;
  chunk: number;
  text: string;
  score: number;
}

export interface KnowledgeAnswer {
  id: number;
  question: string;
  answer: string;
  citations: { n: number; entry: number; title: string; url: string; chunk: number }[];
  answered: boolean;
  created_at: string;
}

/* Phase 5: marketing and social media. */

export type MarketingChannel =
  | 'blog'
  | 'linkedin'
  | 'instagram'
  | 'facebook'
  | 'x'
  | 'tiktok'
  | 'youtube'
  | 'email'
  | 'search_ads'
  | 'social_ads'
  | 'seo'
  | 'events'
  | 'referral'
  | 'other';

export interface Campaign {
  id: number;
  name: string;
  product: number | null;
  product_name: string | null;
  objective: string;
  channels: MarketingChannel[];
  status: 'planned' | 'active' | 'paused' | 'finished';
  starts_on: string;
  ends_on: string | null;
  budget: string | null;
  currency: string;
  utm_campaign: string;
  owner: number | null;
  owner_name: string | null;
  content_count: number;
  created_at: string;
}

export interface SocialAccount {
  id: number;
  channel: MarketingChannel;
  handle: string;
  product: number | null;
  product_name: string | null;
  profile_url: string;
  publisher: 'manual' | 'webhook';
  webhook_url: string;
  active: boolean;
  created_at: string;
}

export type ContentStatus =
  'idea' | 'draft' | 'in_review' | 'approved' | 'published' | 'failed' | 'rejected';

export interface ContentItem {
  id: number;
  campaign: number | null;
  campaign_name: string | null;
  product: number | null;
  product_name: string | null;
  channel: MarketingChannel;
  kind: 'post' | 'article' | 'email' | 'video' | 'ad';
  social_account: number | null;
  social_account_label: string | null;
  title: string;
  brief: string;
  body: string;
  keyword: string;
  language: 'es' | 'en';
  scheduled_for: string | null;
  status: ContentStatus;
  drafted_by_agent: boolean;
  approved_by_name: string | null;
  approved_at: string | null;
  review_note: string;
  publish_task: number | null;
  publish_task_status: string | null;
  published_at: string | null;
  published_url: string;
  publish_error: string;
  created_at: string;
  updated_at: string;
}

export interface ChannelMetricRecord {
  id: number;
  date: string;
  channel: MarketingChannel;
  campaign: number | null;
  campaign_name: string | null;
  product: number | null;
  product_name: string | null;
  impressions: number;
  clicks: number;
  leads: number;
  conversions: number;
  spend: string;
  currency: string;
  created_at: string;
}

export interface KeywordRecord {
  id: number;
  product: number | null;
  product_name: string | null;
  keyword: string;
  language: 'es' | 'en';
  target_url: string;
  monthly_searches: number | null;
  position: number | null;
  previous_position: number | null;
  change: number | null;
  checked_on: string | null;
  created_at: string;
}

export interface MarketingOverview {
  waiting_approval: number;
  due_7d: number;
  published_30d: number;
  failed: number;
  active_campaigns: number;
  agent_publishes_alone: boolean;
  channels: { key: MarketingChannel; label: string; social: boolean }[];
}

export interface CampaignAttribution {
  id: number;
  name: string;
  product: string | null;
  status: Campaign['status'];
  utm_campaign: string;
  spend_cop: string;
  leads: number;
  conversions: number;
  signups: number;
  paying_accounts: number;
  opportunities: number;
  won: number;
  won_value_cop: string;
  cost_per_lead_cop: string | null;
  cost_per_paying_account_cop: string | null;
  return_on_spend: string | null;
}

export interface MarketingAttribution {
  start: string;
  end: string;
  campaigns: CampaignAttribution[];
  channels: {
    channel: MarketingChannel;
    impressions: number;
    clicks: number;
    leads: number;
    conversions: number;
    spend_cop: string;
    click_rate: string | null;
    cost_per_lead_cop: string | null;
  }[];
  signups_by_source: { source: string; signups: number }[];
}

/* Phase 5: support and customer success. */

export type TicketPriority = 'low' | 'medium' | 'high' | 'critical';
export type TicketStatus = 'new' | 'open' | 'waiting' | 'resolved' | 'closed';
export type TicketCategory =
  'question' | 'bug' | 'incident' | 'billing' | 'account' | 'feature' | 'cancellation' | 'other';

export interface Ticket {
  id: number;
  product: number | null;
  product_name: string | null;
  client: number | null;
  client_name: string | null;
  account: number | null;
  requester_name: string;
  requester_email: string;
  subject: string;
  body: string;
  channel: 'email' | 'web' | 'in_app' | 'whatsapp' | 'phone' | 'other';
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  assignee: number | null;
  assignee_name: string | null;
  first_response_due: string | null;
  resolution_due: string | null;
  first_responded_at: string | null;
  resolved_at: string | null;
  breached: boolean;
  overdue: boolean;
  engineering_task: number | null;
  engineering_task_status: string | null;
  incident: number | null;
  incident_title: string | null;
  triage_summary: string;
  suggested_reply: string;
  triaged_by_agent: boolean;
  created_at: string;
  updated_at: string;
}

export interface TicketMessageRecord {
  id: number;
  author_name: string | null;
  from_customer: boolean;
  internal: boolean;
  body: string;
  created_at: string;
}

export interface SupportPolicy {
  targets: Record<TicketPriority, [number, number]>;
  survey_after_resolution: boolean;
  updated_at: string;
}

export interface OnboardingRecord {
  id: number;
  product: number | null;
  product_name: string | null;
  client: number | null;
  client_name: string | null;
  account: number | null;
  customer: string;
  owner: number | null;
  owner_name: string | null;
  status: 'active' | 'done' | 'stalled';
  started_on: string;
  target_on: string | null;
  completed_on: string | null;
  notes: string;
  steps: {
    id: number;
    position: number;
    title: string;
    due_on: string | null;
    done_at: string | null;
  }[];
  progress: { done: number; total: number };
  created_at: string;
}

export interface SatisfactionRecord {
  id: number;
  kind: 'csat' | 'nps';
  score: number;
  comment: string;
  product: number | null;
  product_name: string | null;
  client: number | null;
  client_name: string | null;
  account: number | null;
  ticket: number | null;
  responded_at: string;
  created_at: string;
}

export interface SatisfactionSummary {
  start?: string;
  end?: string;
  csat_responses: number;
  csat_average: number | null;
  csat_satisfied_share: number | null;
  nps_responses: number;
  nps: number | null;
  promoters: number;
  detractors: number;
}

export interface ChurnRiskRecord {
  id: number;
  customer: string;
  product: number | null;
  product_name: string | null;
  client: number | null;
  client_name: string | null;
  account: number | null;
  score: number;
  level: 'low' | 'medium' | 'high';
  signals: { key: string; points: number; detail: string }[];
  analysis: string;
  actions: string[];
  analyzed_at: string | null;
  computed_at: string;
}

export interface HelpArticleRecord {
  id: number;
  product: number | null;
  product_name: string | null;
  slug: string;
  language: 'es' | 'en';
  title: string;
  summary: string;
  body: string;
  published: boolean;
  position: number;
  updated_at: string;
}

export interface CancellationRecord {
  id: number;
  customer: string;
  product: number | null;
  product_name: string | null;
  client: number | null;
  client_name: string | null;
  account: number | null;
  scheduled: boolean;
  reported_at: string;
  status: 'reported' | 'analyzed' | 'recovery' | 'recovered' | 'lost';
  crm_updated_at: string | null;
  reason: string;
  analysis: string;
  recoverable: boolean | null;
  recovery_offer: string;
  opportunity: number | null;
  proposal: number | null;
  proposal_status: string | null;
  proposal_title: string | null;
  result_note: string;
  closed_at: string | null;
  created_at: string;
}

export interface SupportOverview {
  open: number;
  by_priority: Partial<Record<TicketPriority, number>>;
  by_category: Partial<Record<TicketCategory, number>>;
  breached_open: number;
  created_30d: number;
  resolved_30d: number;
  median_first_response_hours: number | null;
  satisfaction_30d: SatisfactionSummary;
  onboardings_active: number;
  churn_risk: Partial<Record<ChurnRiskRecord['level'], number>>;
  cancellations_open: number;
}

/* Phase 6: business autonomy. */

export interface Scorecard {
  start: string;
  end: string;
  runs: number;
  succeeded: number;
  failed: number;
  success_rate: number | null;
  cost_usd: string;
  cost_per_success_usd: string | null;
  cost_per_outcome_usd: string | null;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  reviews: number;
  average_score: number | null;
  accepted: number;
  corrected: number;
  rejected: number;
  interventions: number;
  correction_rate: number | null;
}

export interface Eligibility {
  level: number;
  eligible: boolean;
  checks: { key: string; required: number | string; actual: number | string | null; ok: boolean }[];
  scorecard: Scorecard;
}

export interface AutonomyAgent {
  id: number;
  name: string;
  department: string;
  runtime: AgentRuntime;
  capability: string;
  autonomy_level: number;
  paused: boolean;
  model: string;
  budget_per_month_usd: string | null;
  daily_run_limit: number | null;
  scorecard: Scorecard;
  next_level: Eligibility | null;
  open_promotion: number | null;
}

export interface AutonomyScorecards {
  days: number;
  agents: AutonomyAgent[];
}

export interface RunReviewRecord {
  id: number;
  run: number;
  run_title: string;
  agent_name: string | null;
  score: number;
  outcome: 'accepted' | 'corrected' | 'rejected';
  note: string;
  reviewer_name: string | null;
  created_at: string;
}

export interface ReviewableRun {
  id: number;
  agent: number | null;
  agent_name: string | null;
  action: string;
  title: string;
  status: string;
  model: string;
  cost_usd: string;
  started_at: string;
  finished_at: string | null;
  error: string;
  review: RunReviewRecord | null;
}

export interface PromotionRecord {
  id: number;
  agent: number;
  agent_name: string;
  from_level: number;
  to_level: number;
  status: 'requested' | 'approved' | 'rejected' | 'reverted';
  justification: string;
  evidence: Partial<Eligibility>;
  budget_per_run_usd: string | null;
  budget_per_month_usd: string;
  daily_run_limit: number;
  expires_on: string | null;
  override_reason: string;
  decision_note: string;
  requested_by_name: string | null;
  decided_by_name: string | null;
  decided_at: string | null;
  reverted_at: string | null;
  revert_reason: string;
  created_at: string;
}

export interface ModelRouteRecord {
  id: number;
  action: string;
  model: string;
  enabled: boolean;
  note: string;
  updated_by_name: string | null;
  updated_at: string;
}

export interface AICostReport {
  month: string;
  spend_usd: string;
  budget_usd: string | null;
  budget_share: number | null;
  cache_read_tokens: number;
  cache_saving_usd: string;
  agents: {
    agent: number;
    name: string;
    autonomy_level: number;
    spend_usd: string;
    budget_usd: string | null;
    budget_share: number | null;
    runs: number;
  }[];
  by_action: { action: string; spend_usd: string; runs: number }[];
  by_model: { model: string; spend_usd: string; runs: number }[];
  suggestions: {
    action: string;
    model: string;
    suggested_model: string;
    runs: number;
    success_rate: number;
    average_score: number | null;
    spend_usd: string;
    estimated_saving_usd: string;
  }[];
  models: string[];
}

export interface WorkflowInputSpec {
  type: 'product' | 'int' | 'str' | 'text';
  label: string;
  required: boolean;
}

export interface WorkflowRunRecord {
  id: number;
  template: string;
  label: string;
  objective: number;
  title: string;
  status: string;
  product: string | null;
  started_by: string | null;
  created_at: string;
  steps: {
    task: number;
    title: string;
    department: string;
    status: string;
    assignee: string | null;
    automated: boolean;
  }[];
  done: number;
  total: number;
}

export interface WorkflowOverview {
  catalog: {
    key: string;
    label: string;
    description: string;
    inputs: Record<string, WorkflowInputSpec>;
  }[];
  runs: WorkflowRunRecord[];
}

export type AttentionSeverity = 'critical' | 'high' | 'medium' | 'low';
export type AttentionArea = 'engineering' | 'security' | 'operations' | 'approvals' | 'work';

export interface AttentionReason {
  severity: AttentionSeverity;
  action: string;
  code: string;
  params: Record<string, string | number | string[]>;
}

export interface AttentionItem {
  key: string;
  area: AttentionArea;
  kind: string;
  severity: AttentionSeverity;
  action: string;
  title: string;
  url: string;
  since: string;
  product_id: number | null;
  product_name: string;
  repository: string;
  number: number | null;
  reasons: AttentionReason[];
  snoozed_until: string | null;
}

export interface AttentionInbox {
  generated_at: string;
  total: number;
  by_severity: Record<AttentionSeverity, number>;
  by_area: Record<AttentionArea, number>;
  by_product: { id: number | null; name: string; count: number }[];
  items: AttentionItem[];
}
