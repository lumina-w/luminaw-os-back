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

export interface ProductCatalog {
  product: CatalogProduct | null;
  features: CatalogFeature[];
  plans: CatalogPlan[];
  faqs: CatalogFaq[];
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
  next_action: string;
  follow_up_date: string;
  created_at: string;
  updated_at: string;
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
  full_name: string;
  role: RoleName;
  status: AccountStatus;
  /** null for owners, who see every product. */
  products: number[] | null;
  sections: Section[] | null;
  can_request_changes: boolean;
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
  | 'reactivate';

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

export interface Agent extends Grants {
  id: number;
  user: number;
  name: string;
  description: string;
  status: AccountStatus;
  tokens: AgentToken[];
  created_at: string;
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
