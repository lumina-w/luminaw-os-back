from django.db import migrations, models


def copy_department(apps, schema_editor):
    """A person may now belong to several departments: the one they had becomes the first."""
    Membership = apps.get_model("governance", "Membership")
    for membership in Membership.objects.exclude(department=""):
        membership.departments = [membership.department]
        membership.save(update_fields=["departments"])


def keep_first_department(apps, schema_editor):
    Membership = apps.get_model("governance", "Membership")
    for membership in Membership.objects.all():
        membership.department = (membership.departments or [""])[0]
        membership.save(update_fields=["department"])


class Migration(migrations.Migration):

    dependencies = [
        ("governance", "0023_person_profile_identity"),
    ]

    operations = [
        migrations.AddField(
            model_name="membership",
            name="departments",
            field=models.JSONField(
                blank=True,
                default=list,
                help_text="Virtual office departments (work.models.Department) the owner assigned.",
            ),
        ),
        migrations.RunPython(copy_department, keep_first_department),
        migrations.RemoveField(
            model_name="membership",
            name="department",
        ),
        migrations.AddField(
            model_name="personprofile",
            name="id_document_type",
            field=models.CharField(
                blank=True,
                choices=[
                    ("cc", "Citizenship card"),
                    ("ce", "Foreigner ID card"),
                    ("ti", "Identity card"),
                    ("pa", "Passport"),
                    ("ppt", "Temporary protection permit"),
                ],
                max_length=3,
            ),
        ),
    ]
