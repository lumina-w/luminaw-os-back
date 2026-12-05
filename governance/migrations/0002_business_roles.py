from django.db import migrations

# Frozen copies: migrations must not import app code that can change later.
NEW_GROUPS = ["os-owner", "os-development", "os-commercial", "os-read-only"]
LEGACY_OWNER_GROUP = "os-admin"
LEGACY_READER_GROUPS = ["os-viewer", "os-analyst"]
ALL_SECTIONS = ["catalog", "technical", "commercial"]


def adopt_business_roles(apps, schema_editor):
    """Admins become owners; viewers and analysts become read-only with everything they could already see."""
    Group = apps.get_model("auth", "Group")
    Membership = apps.get_model("governance", "Membership")
    Product = apps.get_model("os_ui", "Product")
    groups = {name: Group.objects.get_or_create(name=name)[0] for name in NEW_GROUPS}

    for legacy in Group.objects.filter(name=LEGACY_OWNER_GROUP):
        for user in legacy.user_set.all():
            user.groups.add(groups["os-owner"])

    product_ids = list(Product.objects.values_list("pk", flat=True))
    readers = Group.objects.filter(name__in=LEGACY_READER_GROUPS)
    for user in {u for group in readers for u in group.user_set.all()}:
        if user.groups.filter(pk=groups["os-owner"].pk).exists():
            continue
        user.groups.add(groups["os-read-only"])
        membership, _ = Membership.objects.get_or_create(user=user, defaults={"sections": ALL_SECTIONS})
        membership.products.set(product_ids)

    Group.objects.filter(name__in=[LEGACY_OWNER_GROUP, *LEGACY_READER_GROUPS]).delete()


def restore_legacy_roles(apps, schema_editor):
    Group = apps.get_model("auth", "Group")
    admin = Group.objects.get_or_create(name=LEGACY_OWNER_GROUP)[0]
    viewer = Group.objects.get_or_create(name="os-viewer")[0]
    Group.objects.get_or_create(name="os-analyst")
    for user in Group.objects.get(name="os-owner").user_set.all():
        user.groups.add(admin)
    for name in ("os-development", "os-commercial", "os-read-only"):
        for user in Group.objects.get(name=name).user_set.all():
            user.groups.add(viewer)
    Group.objects.filter(name__in=NEW_GROUPS).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("governance", "0001_membership"),
        ("os_ui", "0009_remove_personal_portfolio_products"),
        ("auth", "0012_alter_user_first_name_max_length"),
    ]

    operations = [migrations.RunPython(adopt_business_roles, restore_legacy_roles)]
