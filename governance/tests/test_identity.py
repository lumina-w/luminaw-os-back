from django.contrib.auth import get_user_model
from django.test import TestCase

from governance.identity import company_identity, company_username


class CompanyIdentityTests(TestCase):
    def test_initial_of_the_first_name_and_the_first_surname_without_accents(self):
        self.assertEqual(company_username("Valentina María", "Ramírez Gómez"), "vramirez")
        self.assertEqual(company_username("Ñusta", "Peña"), "npena")
        self.assertIsNone(company_username("Ana", "  "))

    def test_a_taken_username_or_email_gets_a_number(self):
        User = get_user_model()
        User.objects.create_user(username="someone", email="vramirez@luminaw.co")
        self.assertEqual(company_identity("Valentina", "Ramírez"), ("vramirez2", "vramirez2@luminaw.co"))
        mine = User.objects.create_user(username="vramirez2", email="x@luminaw.co")
        self.assertEqual(company_identity("Valentina", "Ramírez", exclude_pk=mine.pk), ("vramirez2", "vramirez2@luminaw.co"))
