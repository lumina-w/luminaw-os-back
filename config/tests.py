from django.test import TestCase


class HealthTests(TestCase):
    def test_health_answers_anonymous_without_touching_the_database(self):
        with self.assertNumQueries(0):
            response = self.client.get("/api/v1/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_health_only_answers_get(self):
        self.assertEqual(self.client.post("/api/v1/health/").status_code, 405)
