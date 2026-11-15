from datetime import date, timedelta

from django.core.management.base import BaseCommand

from os_ui.models import (Client, CommercialRelationship, Opportunity, ProcessGuide,
                          ProcessStep, ProductAsset, Service, ToolLink)


class Command(BaseCommand):
    help = "Load idempotent fictional data for local verification."

    def handle(self, *args, **options):
        terracore, _ = ProductAsset.objects.update_or_create(name="TerraCore", defaults={"kind": "product", "description": "Operations workspace for growing teams.", "state": "active", "domain": "https://terracore.example.test", "repository_url": "https://github.com/luminaw/terracore", "administration_url": "https://admin.terracore.example.test", "documentation_url": "https://docs.terracore.example.test"})
        landing, _ = ProductAsset.objects.update_or_create(name="Lúmina W landing", defaults={"kind": "web_asset", "description": "Company landing page.", "state": "active", "domain": "https://luminaw.example.test"})
        service, _ = Service.objects.update_or_create(name="Security assessment", defaults={"description": "Application security assessment.", "scope": "Architecture, code, and deployment review.", "state": "active"})
        client, _ = Client.objects.update_or_create(name="Aurora Labs", defaults={"contact_name": "Maya Rios", "email": "maya@aurora.example.test", "notes": "Fictional client for local verification."})
        CommercialRelationship.objects.get_or_create(client=client, product=terracore, defaults={"source": "manual", "terra_account_url": "https://admin.terracore.example.test/accounts/aurora"})
        Opportunity.objects.update_or_create(party_name="Northwind Studio", product=terracore, defaults={"stage": "conversation", "next_action": "Share the TerraCore walkthrough.", "follow_up_date": date.today()})
        Opportunity.objects.update_or_create(party_name="Cedar Works", service=service, defaults={"stage": "proposal", "next_action": "Review the assessment proposal.", "follow_up_date": date.today() - timedelta(days=1)})
        ToolLink.objects.update_or_create(name="GitHub", defaults={"url": "https://github.com", "purpose": "Source repositories and project tracking.", "product_asset": terracore})
        ToolLink.objects.update_or_create(name="Hosting", defaults={"url": "https://vercel.com", "purpose": "Web deployment access.", "product_asset": landing})
        guides = {
            "Register a client": ("Use when a company or person becomes a client.", ["Create or locate the client record.", "Add the principal contact and notes.", "Create one relationship for every product or service.", "For TerraCore, record the original account link when available."]),
            "Follow up on an opportunity": ("Use before contacting a prospect or client about an open opportunity.", ["Review the current stage and last next action.", "Complete the planned contact.", "Set the next action and local follow-up date.", "[confirm] Mark the opportunity as won only after confirming the commercial decision."]),
            "Publish landing and blog": ("Use for a verified release of the company landing or blog.", ["[confirm] Confirm the content owner and final copy.", "[confirm] Confirm the target branch and deployment environment.", "Deploy through the configured hosting provider.", "Verify the public URL and record the result in the release context."]),
        }
        for title, (when_to_use, steps) in guides.items():
            guide, _ = ProcessGuide.objects.update_or_create(title=title, defaults={"when_to_use": when_to_use})
            guide.steps.all().delete()
            for position, content in enumerate(steps, 1):
                ProcessStep.objects.create(guide=guide, position=position, content=content.removeprefix("[confirm] "), requires_confirmation=content.startswith("[confirm]"))
        self.stdout.write(self.style.SUCCESS("Fictional demo data loaded."))
