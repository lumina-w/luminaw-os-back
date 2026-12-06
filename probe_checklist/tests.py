from django.test import SimpleTestCase


class ChecklistProbe(SimpleTestCase):
    def test_fails_on_purpose(self):
        self.assertEqual(1, 2)
