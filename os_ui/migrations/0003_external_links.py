from django.db import migrations, models
import django.db.models.deletion


def migrate_product_links(apps, schema_editor):
    Product = apps.get_model("os_ui", "Product")
    ExternalLink = apps.get_model("os_ui", "ExternalLink")
    for product in Product.objects.all():
        for name, url in [
            ("Website", product.domain),
            ("Repository", product.repository_url),
            ("Administration", product.administration_url),
            ("Documentation", product.documentation_url),
        ]:
            if url:
                ExternalLink.objects.get_or_create(product=product, url=url, defaults={"name": name})


class Migration(migrations.Migration):
    dependencies = [("os_ui", "0002_product_types")]

    operations = [
        migrations.CreateModel(
            name="ExternalLink",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=120)),
                ("url", models.URLField()),
                ("description", models.TextField(blank=True)),
                ("product", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name="external_links", to="os_ui.product")),
                ("service", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name="external_links", to="os_ui.service")),
            ],
            options={"ordering": ["name"]},
        ),
        migrations.AddConstraint(
            model_name="externallink",
            constraint=models.CheckConstraint(condition=(models.Q(product__isnull=False, service__isnull=True) | models.Q(product__isnull=True, service__isnull=False)), name="external_link_one_target"),
        ),
        migrations.AddConstraint(model_name="externallink", constraint=models.UniqueConstraint(fields=("product", "url"), name="unique_product_external_link")),
        migrations.AddConstraint(model_name="externallink", constraint=models.UniqueConstraint(fields=("service", "url"), name="unique_service_external_link")),
        migrations.RunPython(migrate_product_links, migrations.RunPython.noop),
        migrations.RemoveField(model_name="product", name="domain"),
        migrations.RemoveField(model_name="product", name="repository_url"),
        migrations.RemoveField(model_name="product", name="administration_url"),
        migrations.RemoveField(model_name="product", name="documentation_url"),
    ]
