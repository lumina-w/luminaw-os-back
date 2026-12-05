from django.db import migrations


def remove_personal_products(apps, schema_editor):
    Product = apps.get_model("os_ui", "Product")
    Product.objects.using(schema_editor.connection.alias).filter(
        name__in=["NullBreach", "Wavival portfolio"]
    ).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("os_ui", "0008_public_catalog_commercial_fields"),
        ("integrations", "0004_sync_frequency_checkpoint_and_counters"),
    ]

    operations = [migrations.RunPython(remove_personal_products, migrations.RunPython.noop)]
