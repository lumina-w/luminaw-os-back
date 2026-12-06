from django.db import migrations


def username_from_email(apps, schema_editor):
    """The username is the part of the email before "@"; existing people are aligned once."""
    User = apps.get_model("auth", "User")
    Agent = apps.get_model("governance", "Agent")
    agents = set(Agent.objects.exclude(user=None).values_list("user_id", flat=True))
    for user in User.objects.exclude(email="").exclude(pk__in=agents).order_by("pk"):
        local = user.email.split("@", 1)[0][:150]
        if not local or user.username == local:
            continue
        if User.objects.filter(username__iexact=local).exclude(pk=user.pk).exists():
            continue
        user.username = local
        user.save(update_fields=["username"])


class Migration(migrations.Migration):
    dependencies = [("governance", "0021_person_profile_and_sessions"), ("auth", "0012_alter_user_first_name_max_length")]

    operations = [migrations.RunPython(username_from_email, migrations.RunPython.noop)]
