from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("governance", "0027_idempotency_record"),
    ]

    operations = [
        migrations.AddField(
            model_name="agent",
            name="reports_to",
            field=models.ForeignKey(
                blank=True,
                help_text="Agent it reports to, normally the orchestrator; empty means it reports to the owner.",
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="reports",
                to="governance.agent",
            ),
        ),
    ]
