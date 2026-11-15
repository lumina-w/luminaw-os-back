from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("os_ui", "0001_initial")]

    operations = [
        migrations.RenameModel(old_name="ProductAsset", new_name="Product"),
        migrations.RenameField(model_name="toollink", old_name="product_asset", new_name="product"),
        migrations.AddField(
            model_name="product",
            name="product_type",
            field=models.CharField(
                choices=[
                    ("web_application", "Web application"),
                    ("mobile_application", "Mobile application"),
                    ("landing_page", "Landing page"),
                    ("api_backend", "API or backend"),
                    ("ai_chatbot", "AI chatbot"),
                ],
                default="web_application",
                max_length=24,
            ),
        ),
        migrations.RemoveField(model_name="product", name="kind"),
        migrations.AlterModelOptions(name="product", options={"ordering": ["product_type", "name"]}),
    ]
