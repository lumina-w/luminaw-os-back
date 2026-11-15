from django.contrib import admin
from .models import Client, CommercialRelationship, Opportunity, ProcessGuide, ProcessStep, ProductAsset, Service, ToolLink

admin.site.register([Client, CommercialRelationship, Opportunity, ProcessGuide, ProcessStep, ProductAsset, Service, ToolLink])
