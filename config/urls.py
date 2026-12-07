from django.contrib import admin
from django.contrib.auth import views as auth_views
from django.urls import include, path
from config.health import health
from integrations.views import integration_status
from os_ui import views
from public_api import views as public_api_views

urlpatterns = [
    path("admin/", admin.site.urls), path("i18n/", include("django.conf.urls.i18n")),
    path("login/", views.login_view, name="login"), path("logout/", auth_views.LogoutView.as_view(), name="logout"),
    path("login/verify/", views.mfa_verify, name="mfa-verify"), path("login/setup/", views.mfa_setup, name="mfa-setup"),
    path("", views.dashboard, name="dashboard"), path("public-catalog/", views.public_catalog, name="public-catalog"), path("profile/", views.profile, name="profile"), path("terracore/", views.terracore_detail, name="terracore-detail"),
    path("products/", views.product_list, name="product-list"), path("products/new/", views.product_create, name="product-create"), path("products/<int:pk>/", views.product_detail, name="product-detail"), path("products/<int:pk>/edit/", views.product_edit, name="product-edit"), path("products/<int:pk>/clients/", views.product_add_client, name="product-add-client"), path("products/<int:pk>/links/new/", views.product_link_create, name="product-link-create"),
    path("services/", views.service_list, name="service-list"), path("services/new/", views.service_create, name="service-create"), path("services/<int:pk>/", views.service_detail, name="service-detail"), path("services/<int:pk>/edit/", views.service_edit, name="service-edit"), path("services/<int:pk>/links/new/", views.service_link_create, name="service-link-create"), path("links/<int:pk>/edit/", views.external_link_edit, name="external-link-edit"),
    path("clients/", views.client_list, name="client-list"), path("clients/new/", views.client_create, name="client-create"), path("clients/<int:pk>/edit/", views.client_edit, name="client-edit"),
    path("opportunities/", views.opportunity_list, name="opportunity-list"), path("opportunities/new/", views.opportunity_create, name="opportunity-form"), path("opportunities/<int:pk>/", views.opportunity_detail, name="opportunity-detail"), path("opportunities/<int:pk>/edit/", views.opportunity_edit, name="opportunity-edit"), path("opportunities/<int:pk>/win/", views.opportunity_win, name="opportunity-win"),
    path("tools/", views.tool_list, name="tool-list"), path("tools/new/", views.tool_create, name="tool-create"), path("tools/<int:pk>/edit/", views.tool_edit, name="tool-edit"),
    path("processes/", views.guide_list, name="guide-list"), path("processes/new/", views.guide_create, name="guide-create"), path("processes/<int:pk>/", views.guide_detail, name="guide-detail"), path("processes/<int:pk>/edit/", views.guide_edit, name="guide-edit"),
    path("integrations/", integration_status, name="integration-status"),
    path("api/v1/health/", health, name="health"),
    path("api/v1/", include("api.urls")),
    path("api/public/v1/leads/", public_api_views.public_lead, name="public-api-lead"),
    path("api/public/v1/leads/unsubscribe/", public_api_views.public_lead_unsubscribe, name="public-api-lead-unsubscribe"),
    path("api/public/v1/whatsapp/webhook/", public_api_views.whatsapp_webhook, name="public-api-whatsapp-webhook"),
    path("api/public/v1/services/", public_api_views.public_service_list, name="public-api-service-list"),
    path("api/public/v1/products/", public_api_views.public_product_list, name="public-api-product-list"),
    path("api/public/v1/products/<slug:slug>/", public_api_views.public_product_detail, name="public-api-product-detail"),
    path("api/public/v1/help/", public_api_views.public_help_articles, name="public-api-help"),
    path("api/public/v1/landing/", public_api_views.public_landing_payload, name="public-api-landing"),
]
