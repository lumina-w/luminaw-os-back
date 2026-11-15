from django.contrib import admin
from .models import Client, CommercialRelationship, ExternalLink, Opportunity, ProcessGuide, ProcessStep, Product, Service, ToolLink

admin.site.register([Client, CommercialRelationship, ExternalLink, Opportunity, ProcessGuide, ProcessStep, Product, Service, ToolLink])
