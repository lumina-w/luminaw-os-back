from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView
from rest_framework.routers import DefaultRouter

from api import profile, recovery, views
from api.agents import AgentViewSet
from api.approvals import ApprovalViewSet
from api.audit import ChangeRecordViewSet
from api.platform import (
    ChecklistViewSet,
    CredentialViewSet,
    DesignSystemViewSet,
    IncidentViewSet,
    OpsAlertViewSet,
    ResourceViewSet,
    SubscriptionViewSet,
    cost_summary,
    engineering_overview,
    product_platform,
)
from api.operations import DeployRequestViewSet, DeployWorkflowViewSet, ObservabilityLinkViewSet, RestoreDrillViewSet, availability
from api.security import (
    AccessReviewItemViewSet,
    AccessReviewViewSet,
    DependencyRuleViewSet,
    LegalNoticeViewSet,
    PersonalDataViewSet,
    SecretRotationViewSet,
    SecurityAuditViewSet,
    VulnerabilityViewSet,
    policy,
    security_overview,
)
from api.attention import attention_inbox, attention_snooze
from api.executive import DecisionViewSet, KPIViewSet, executive_dashboard, metric_registry, refresh_kpis
from api.knowledgebase import EntryViewSet, EvalCaseViewSet, EvalRunViewSet, knowledge_ask, knowledge_search
from api.product_intel import RoadmapItemViewSet, product_intelligence, product_portfolio
from api.orchestration import approve_plan, briefings, compose_briefing, knowledge_index, propose_plan, publish_issue, refresh_knowledge
from api.office import agent_messages, company_settings, executive_summary, office_floor, office_overview, roles_matrix
from api.whatsapp import conversation_messages, conversation_takeover, conversations
from api.commercial import ContractViewSet, DemoViewSet, ProposalTemplateViewSet, ProposalViewSet, commercial_summary, draft_proposal
from api.projects import (
    ClientProjectViewSet,
    DeliverableViewSet,
    MemberViewSet,
    MilestoneViewSet,
    SprintReportViewSet,
    SprintViewSet,
    StoryViewSet,
    repository_templates,
    team_candidates,
)
from api.finance import ExchangeRateViewSet, ExpenseViewSet, FinanceReportViewSet, InvoiceViewSet, cash_flow, overview, profitability, subscriptions
from api.autonomy import ModelRouteViewSet, PromotionViewSet, ReviewableRunViewSet, agent_detail, ai_costs, lower_agent, scorecards, workflow_runs
from api.marketing import CampaignViewSet, ChannelMetricViewSet, ContentViewSet, KeywordViewSet, SocialAccountViewSet, marketing_attribution, marketing_overview
from api.support import (
    CancellationViewSet,
    ChurnRiskViewSet,
    HelpArticleViewSet,
    OnboardingViewSet,
    SatisfactionViewSet,
    TicketViewSet,
    support_overview,
    support_policy,
)
from api.design import BrandAssetViewSet, DesignReleaseViewSet, DesignReviewViewSet, TokenChangeViewSet, design_catalog
from api.engineering import (
    ArchitectureProposalViewSet,
    DeploymentViewSet,
    ReleaseViewSet,
    StandardsResultViewSet,
    StandardsRuleViewSet,
    TechDebtViewSet,
    engineering_history,
)
from api.hub import IntegrationViewSet, RepositoryViewSet, SecurityAlertViewSet, github_webhook, integrations_catalog
from api.handbook import HandbookArticleViewSet, HandbookSectionViewSet
from api import notifications
from api.people import InvitationViewSet, PersonViewSet, accept_invitation
from api.work import EventViewSet, ObjectiveViewSet, RunViewSet, ScheduleViewSet, TaskViewSet, TriggerViewSet, work_catalog

router = DefaultRouter()
router.register("products", views.ProductViewSet, basename="api-product")
router.register("services", views.ServiceViewSet, basename="api-service")
router.register("links", views.ExternalLinkViewSet, basename="api-link")
router.register("clients", views.ClientViewSet, basename="api-client")
router.register("contacts", views.ContactViewSet, basename="api-contact")
router.register("leads", views.LeadViewSet, basename="api-lead")
router.register("opportunities", views.OpportunityViewSet, basename="api-opportunity")
router.register("tools", views.ToolLinkViewSet, basename="api-tool")
router.register("processes", views.ProcessGuideViewSet, basename="api-process")
router.register("approvals", ApprovalViewSet, basename="api-approval")
router.register("invitations", InvitationViewSet, basename="api-invitation")
router.register("people", PersonViewSet, basename="api-person")
router.register("audit", ChangeRecordViewSet, basename="api-audit")
router.register("agents", AgentViewSet, basename="api-agent")
router.register("objectives", ObjectiveViewSet, basename="api-objective")
router.register("tasks", TaskViewSet, basename="api-task")
router.register("schedules", ScheduleViewSet, basename="api-schedule")
router.register("triggers", TriggerViewSet, basename="api-trigger")
router.register("events", EventViewSet, basename="api-event")
router.register("runs", RunViewSet, basename="api-run")
router.register("hub/integrations", IntegrationViewSet, basename="api-hub-integration")
router.register("hub/repositories", RepositoryViewSet, basename="api-hub-repository")
router.register("hub/alerts", SecurityAlertViewSet, basename="api-hub-alert")
router.register("platform/resources", ResourceViewSet, basename="api-platform-resource")
router.register("platform/alerts", OpsAlertViewSet, basename="api-platform-alert")
router.register("platform/checklist", ChecklistViewSet, basename="api-platform-checklist")
router.register("platform/incidents", IncidentViewSet, basename="api-platform-incident")
router.register("platform/credentials", CredentialViewSet, basename="api-platform-credential")
router.register("platform/design-systems", DesignSystemViewSet, basename="api-platform-design-system")
router.register("platform/subscriptions", SubscriptionViewSet, basename="api-platform-subscription")
router.register("platform/restore-drills", RestoreDrillViewSet, basename="api-platform-restore-drill")
router.register("platform/observability", ObservabilityLinkViewSet, basename="api-platform-observability")
router.register("platform/deploy-workflows", DeployWorkflowViewSet, basename="api-platform-deploy-workflow")
router.register("platform/deploys", DeployRequestViewSet, basename="api-platform-deploy")
router.register("security/vulnerabilities", VulnerabilityViewSet, basename="api-security-vulnerability")
router.register("security/audits", SecurityAuditViewSet, basename="api-security-audit")
router.register("security/dependency-rules", DependencyRuleViewSet, basename="api-security-dependency-rule")
router.register("security/access-reviews", AccessReviewViewSet, basename="api-security-access-review")
router.register("security/access-review-items", AccessReviewItemViewSet, basename="api-security-access-review-item")
router.register("security/rotations", SecretRotationViewSet, basename="api-security-rotation")
router.register("security/personal-data", PersonalDataViewSet, basename="api-security-personal-data")
router.register("security/legal-notices", LegalNoticeViewSet, basename="api-security-legal-notice")
router.register("commercial/templates", ProposalTemplateViewSet, basename="api-commercial-template")
router.register("commercial/proposals", ProposalViewSet, basename="api-commercial-proposal")
router.register("commercial/contracts", ContractViewSet, basename="api-commercial-contract")
router.register("commercial/demos", DemoViewSet, basename="api-commercial-demo")
router.register("projects", ClientProjectViewSet, basename="api-project")
router.register("project-members", MemberViewSet, basename="api-project-member")
router.register("project-stories", StoryViewSet, basename="api-project-story")
router.register("project-sprints", SprintViewSet, basename="api-project-sprint")
router.register("project-deliverables", DeliverableViewSet, basename="api-project-deliverable")
router.register("project-milestones", MilestoneViewSet, basename="api-project-milestone")
router.register("sprint-reports", SprintReportViewSet, basename="api-sprint-report")
router.register("finance/rates", ExchangeRateViewSet, basename="api-finance-rate")
router.register("finance/invoices", InvoiceViewSet, basename="api-finance-invoice")
router.register("finance/expenses", ExpenseViewSet, basename="api-finance-expense")
router.register("finance/reports", FinanceReportViewSet, basename="api-finance-report")
router.register("engineering/releases", ReleaseViewSet, basename="api-engineering-release")
router.register("engineering/deployments", DeploymentViewSet, basename="api-engineering-deployment")
router.register("engineering/debt", TechDebtViewSet, basename="api-engineering-debt")
router.register("engineering/standards-rules", StandardsRuleViewSet, basename="api-engineering-standards-rule")
router.register("engineering/standards-results", StandardsResultViewSet, basename="api-engineering-standards-result")
router.register("engineering/proposals", ArchitectureProposalViewSet, basename="api-engineering-proposal")
router.register("design/releases", DesignReleaseViewSet, basename="api-design-release")
router.register("design/token-changes", TokenChangeViewSet, basename="api-design-token-change")
router.register("design/reviews", DesignReviewViewSet, basename="api-design-review")
router.register("design/assets", BrandAssetViewSet, basename="api-design-asset")
router.register("executive/kpis", KPIViewSet, basename="api-executive-kpi")
router.register("executive/decisions", DecisionViewSet, basename="api-executive-decision")
router.register("knowledge/entries", EntryViewSet, basename="api-knowledge-entry")
router.register("knowledge/eval-cases", EvalCaseViewSet, basename="api-knowledge-eval-case")
router.register("knowledge/eval-runs", EvalRunViewSet, basename="api-knowledge-eval-run")
router.register("autonomy/runs", ReviewableRunViewSet, basename="api-autonomy-run")
router.register("autonomy/promotions", PromotionViewSet, basename="api-autonomy-promotion")
router.register("autonomy/model-routes", ModelRouteViewSet, basename="api-autonomy-model-route")
router.register("marketing/campaigns", CampaignViewSet, basename="api-marketing-campaign")
router.register("marketing/content", ContentViewSet, basename="api-marketing-content")
router.register("marketing/accounts", SocialAccountViewSet, basename="api-marketing-account")
router.register("marketing/metrics", ChannelMetricViewSet, basename="api-marketing-metric")
router.register("marketing/keywords", KeywordViewSet, basename="api-marketing-keyword")
router.register("support/tickets", TicketViewSet, basename="api-support-ticket")
router.register("support/onboardings", OnboardingViewSet, basename="api-support-onboarding")
router.register("support/satisfaction", SatisfactionViewSet, basename="api-support-satisfaction")
router.register("support/churn-risks", ChurnRiskViewSet, basename="api-support-churn-risk")
router.register("support/help-articles", HelpArticleViewSet, basename="api-support-help-article")
router.register("support/cancellations", CancellationViewSet, basename="api-support-cancellation")
router.register("roadmap", RoadmapItemViewSet, basename="api-roadmap")
router.register("handbook/sections", HandbookSectionViewSet, basename="api-handbook-section")
router.register("handbook/articles", HandbookArticleViewSet, basename="api-handbook-article")

urlpatterns = [
    path("auth/csrf/", views.auth_csrf, name="api-auth-csrf"),
    path("auth/me/", views.auth_me, name="api-auth-me"),
    path("auth/login/", views.auth_login, name="api-auth-login"),
    path("auth/logout/", views.auth_logout, name="api-auth-logout"),
    path("auth/mfa/setup/", views.auth_mfa_setup, name="api-auth-mfa-setup"),
    path("auth/mfa/verify/", views.auth_mfa_verify, name="api-auth-mfa-verify"),
    path("auth/password-reset/", recovery.password_reset, name="api-auth-password-reset"),
    path("auth/password-reset/code/", recovery.password_reset_code, name="api-auth-password-reset-code"),
    path("auth/password-reset/verify/", recovery.password_reset_verify, name="api-auth-password-reset-verify"),
    path("auth/recovery/owners/", recovery.recovery_owners, name="api-auth-recovery-owners"),
    path("auth/recovery/requests/", recovery.reset_request, name="api-auth-recovery-requests"),
    path("auth/invitations/<str:token>/", accept_invitation, name="api-auth-invitation"),
    path("profile/", profile.profile_update, name="api-profile"),
    path("profile/password/", profile.profile_password, name="api-profile-password"),
    path("profile/authenticator/", profile.profile_authenticator, name="api-profile-authenticator"),
    path("profile/photo/", profile.profile_photo, name="api-profile-photo"),
    path("profile/details/", profile.profile_details, name="api-profile-details"),
    path("profile/sessions/", profile.profile_sessions, name="api-profile-sessions"),
    path("profile/sessions/<int:pk>/", profile.profile_session_end, name="api-profile-session-end"),
    path("profile/activity/", profile.profile_activity, name="api-profile-activity"),
    path("users/<int:pk>/photo/", profile.user_photo, name="api-user-photo"),
    path("notifications/", notifications.notification_list, name="api-notifications"),
    path("notifications/<int:pk>/read/", notifications.notification_read, name="api-notification-read"),
    path("notifications/read-all/", notifications.notification_read_all, name="api-notifications-read-all"),
    path("notifications/push/", notifications.push_settings, name="api-notifications-push"),
    path("notifications/push/subscribe/", notifications.push_subscribe, name="api-notifications-push-subscribe"),
    path("notifications/push/unsubscribe/", notifications.push_unsubscribe, name="api-notifications-push-unsubscribe"),
    path("platform/costs/", cost_summary, name="api-platform-costs"),
    path("security/policy/", policy, name="api-security-policy"),
    path("security/overview/", security_overview, name="api-security-overview"),
    path("platform/availability/", availability, name="api-platform-availability"),
    path("platform/engineering/", engineering_overview, name="api-platform-engineering"),
    path("products/<int:product_id>/platform/", product_platform, name="api-product-platform"),
    path("objectives/<int:pk>/plan/", propose_plan, name="api-objective-plan"),
    path("objectives/<int:pk>/approve-plan/", approve_plan, name="api-objective-approve-plan"),
    path("tasks/<int:pk>/publish-issue/", publish_issue, name="api-task-publish-issue"),
    path("briefings/", briefings, name="api-briefings"),
    path("briefings/compose/", compose_briefing, name="api-briefings-compose"),
    path("knowledge/", knowledge_index, name="api-knowledge"),
    path("knowledge/index/", refresh_knowledge, name="api-knowledge-index"),
    path("office/", office_overview, name="api-office"),
    path("office/executive/", executive_summary, name="api-office-executive"),
    path("office/floor/", office_floor, name="api-office-floor"),
    path("office/agents/<int:pk>/messages/", agent_messages, name="api-office-agent-messages"),
    path("whatsapp/conversations/", conversations, name="api-whatsapp-conversations"),
    path("whatsapp/conversations/<int:pk>/messages/", conversation_messages, name="api-whatsapp-messages"),
    path("whatsapp/conversations/<int:pk>/takeover/", conversation_takeover, name="api-whatsapp-takeover"),
    path("settings/company/", company_settings, name="api-settings-company"),
    path("roles/", roles_matrix, name="api-roles"),
    path("hub/catalog/", integrations_catalog, name="api-hub-catalog"),
    path("hooks/github/", github_webhook, name="api-hook-github"),
    path("work/catalog/", work_catalog, name="api-work-catalog"),
    path("commercial/summary/", commercial_summary, name="api-commercial-summary"),
    path("finance/overview/", overview, name="api-finance-overview"),
    path("finance/cash-flow/", cash_flow, name="api-finance-cash-flow"),
    path("finance/subscriptions/", subscriptions, name="api-finance-subscriptions"),
    path("finance/profitability/", profitability, name="api-finance-profitability"),
    path("projects/repository-templates/", repository_templates, name="api-project-repository-templates"),
    path("projects/team-candidates/", team_candidates, name="api-project-team-candidates"),
    path("commercial/opportunities/<int:pk>/draft-proposal/", draft_proposal, name="api-commercial-draft-proposal"),
    path("design/catalog/", design_catalog, name="api-design-catalog"),
    path("engineering/history/", engineering_history, name="api-engineering-history"),
    path("attention/", attention_inbox, name="api-attention"),
    path("attention/snooze/", attention_snooze, name="api-attention-snooze"),
    path("executive/dashboard/", executive_dashboard, name="api-executive-dashboard"),
    path("executive/metrics/", metric_registry, name="api-executive-metrics"),
    path("executive/refresh/", refresh_kpis, name="api-executive-refresh"),
    path("knowledge/search/", knowledge_search, name="api-knowledge-search"),
    path("knowledge/ask/", knowledge_ask, name="api-knowledge-ask"),
    path("autonomy/scorecards/", scorecards, name="api-autonomy-scorecards"),
    path("autonomy/agents/<int:agent_id>/", agent_detail, name="api-autonomy-agent"),
    path("autonomy/agents/<int:agent_id>/lower/", lower_agent, name="api-autonomy-lower"),
    path("autonomy/costs/", ai_costs, name="api-autonomy-costs"),
    path("autonomy/workflows/", workflow_runs, name="api-autonomy-workflows"),
    path("marketing/overview/", marketing_overview, name="api-marketing-overview"),
    path("marketing/attribution/", marketing_attribution, name="api-marketing-attribution"),
    path("support/overview/", support_overview, name="api-support-overview"),
    path("support/policy/", support_policy, name="api-support-policy"),
    path("product-intel/", product_portfolio, name="api-product-portfolio"),
    path("product-intel/<int:product_id>/", product_intelligence, name="api-product-intelligence"),
    path("dashboard/", views.dashboard_overview, name="api-dashboard"),
    path("public-catalog/", views.public_catalog_overview, name="api-public-catalog"),
    path("integrations/", views.integrations_overview, name="api-integrations"),
    path("schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path("docs/", SpectacularSwaggerView.as_view(url_name="api-schema"), name="api-docs"),
    path("redoc/", SpectacularRedocView.as_view(url_name="api-schema"), name="api-redoc"),
    path("", include(router.urls)),
]
