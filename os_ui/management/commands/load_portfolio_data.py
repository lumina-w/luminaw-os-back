from django.core.management.base import BaseCommand

from os_ui.models import ExternalLink, Product, PublishState, Service


class Command(BaseCommand):
    help = "Load the published Lúmina W portfolio products and services."

    def handle(self, *args, **options):
        products = [
            {
                "name": "TerraCore",
                "product_type": Product.ProductType.WEB_APPLICATION,
                "description": "Agroindustrial operations platform for animals, crops, production, health, and finances, including offline work.",
                "links": [("Public application", "https://terracoreapp.co", "TerraCore public site.")],
            },
            {
                "name": "OKroot",
                "product_type": Product.ProductType.MOBILE_APPLICATION,
                "description": "Personalized nutrition application that scans food labels for celiac disease, diabetes, and lactose intolerance profiles.",
                "links": [("Public application", "https://okroot.co", "OKroot public site.")],
            },
            {
                "name": "Mikairo",
                "product_type": Product.ProductType.MOBILE_APPLICATION,
                "description": "Habit tracking progressive web application with offline use and calendar integration.",
                # No public link yet: the landing is in its waitlist phase and its domain is not final.
                "links": [],
            },
            {
                "name": "NullBreach",
                "product_type": Product.ProductType.AI_CHATBOT,
                "description": "AI-powered application security chat for code analysis, severity, impact, and remediation guidance.",
                "links": [("Portfolio case study", "https://wavival.dev", "NullBreach is presented in the Wavival portfolio.")],
            },
            {
                "name": "Wavival portfolio",
                "product_type": Product.ProductType.LANDING_PAGE,
                "description": "Portfolio and service site for custom software, digital marketing, chatbots, and applications.",
                "links": [("Public website", "https://wavival.dev", "Wavival portfolio and service site.")],
            },
            {
                "name": "Lúmina W",
                "product_type": Product.ProductType.LANDING_PAGE,
                "description": "Lúmina W company site for SaaS B2B products, custom software, automation, and applied AI.",
                "links": [("Public website", "https://luminaw.co", "Lúmina W company site.")],
            },
        ]
        services = [
            ("Custom software development", "Software designed for a client operation.", "Discovery, architecture, implementation, launch, support, and ongoing evolution."),
            ("Process automation", "Automation for manual operational workflows.", "Workflow mapping, automation design, data connections, and operational monitoring."),
            ("Web applications and platforms", "Web applications and internal business platforms.", "Multi-user interfaces, business logic, dashboards, roles, and scalable delivery."),
            ("Mobile applications", "Mobile and progressive web applications.", "Product design, offline-capable flows, integrations, and production delivery."),
            ("Landing pages and websites", "Digital presence built to explain and convert.", "Information architecture, responsive implementation, accessibility, SEO, and performance."),
            ("APIs and backends", "Backend systems and REST APIs for products and integrations.", "Data modeling, authentication, business logic, integrations, documentation, and testing."),
            ("AI chatbots and integrations", "Applied AI assistants and workflows for business data.", "Chatbot design, OpenAI or Claude integrations, prompt workflows, and system integration."),
            ("Application security", "Security built into applications from the architecture stage.", "OWASP-aligned reviews, secure development practices, threat analysis, and remediation guidance."),
        ]

        for item in products:
            links = item.pop("links")
            product, _ = Product.objects.update_or_create(
                name=item["name"],
                defaults={**item, "state": PublishState.ACTIVE},
            )
            for name, url, description in links:
                ExternalLink.objects.update_or_create(product=product, url=url, defaults={"name": name, "description": description})
        for name, description, scope in services:
            Service.objects.update_or_create(
                name=name,
                defaults={"description": description, "scope": scope, "state": PublishState.ACTIVE},
            )
        self.stdout.write(self.style.SUCCESS("Published portfolio products and services loaded."))
