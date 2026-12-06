from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase


class BusinessRolesMigrationTests(TransactionTestCase):
    """Legacy panel groups map onto business roles without anyone losing what they could see."""

    before = [("governance", "0001_membership")]
    after = [("governance", "0002_business_roles")]

    def migrate(self, targets):
        executor = MigrationExecutor(connection)
        executor.loader.build_graph()
        executor.migrate(targets)
        return executor.loader.project_state(targets).apps

    def tearDown(self):
        self.migrate(MigrationExecutor(connection).loader.graph.leaf_nodes())

    def test_admins_become_owners_and_readers_keep_their_visibility(self):
        apps = self.migrate(self.before)
        Group = apps.get_model("auth", "Group")
        User = apps.get_model("auth", "User")
        Product = apps.get_model("os_ui", "Product")
        product = Product.objects.create(name="TerraCore", slug="terracore", description="x")
        for name, group in (("ana", "os-admin"), ("bo", "os-analyst"), ("cy", "os-viewer")):
            User.objects.create(username=name).groups.add(Group.objects.get_or_create(name=group)[0])

        apps = self.migrate(self.after)
        User = apps.get_model("auth", "User")
        Membership = apps.get_model("governance", "Membership")
        groups = {u.username: sorted(u.groups.values_list("name", flat=True)) for u in User.objects.all()}
        self.assertEqual(groups, {"ana": ["os-owner"], "bo": ["os-read-only"], "cy": ["os-read-only"]})
        self.assertFalse(Membership.objects.filter(user__username="ana").exists())
        for name in ("bo", "cy"):
            membership = Membership.objects.get(user__username=name)
            self.assertEqual(sorted(membership.sections), ["catalog", "commercial", "technical"])
            self.assertEqual(list(membership.products.values_list("pk", flat=True)), [product.pk])
