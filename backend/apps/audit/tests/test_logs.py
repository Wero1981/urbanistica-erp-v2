from datetime import datetime, timezone

from rest_framework.test import APITestCase

from apps.accounts.models import Role, User
from ..models import AuditLog


class AuditListTests(APITestCase):
    url = "/api/audit/logs/"

    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create(username="ana", role=Role.objects.create(code="administrador"))
        cls.reader = User.objects.create(username="lector", email="lector@example.test", role=Role.objects.create(code="consulta"))

    def test_permissions(self):
        self.assertEqual(self.client.get(self.url).status_code, 401)
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.get(self.url).status_code, 403)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post(self.url, {}).status_code, 405)
        self.assertEqual(self.client.delete(self.url).status_code, 405)

    def test_filters_and_local_midnight(self):
        self.client.force_authenticate(self.admin)
        for hour in (5, 6):
            event = AuditLog.objects.create(username="Ana", company_name="Empresa Norte",
                                            module="system", action="login_failed", success=False)
            AuditLog.objects.filter(pk=event.pk).update(created_at=datetime(2026, 12, 27, hour, tzinfo=timezone.utc))
        params = dict(username="an", company="norte", module="system", action="login_failed",
                      success="false", start="2026-12-26", end="2026-12-26")
        result = self.client.get(self.url, params)
        self.assertEqual(result.data["count"], 1)
        self.assertNotIn("password", result.data["results"][0])
        self.assertIn("no-store", result["Cache-Control"])
        for key, value in dict(username="otro", company="Sur", module="vehicles", action="login", success="true").items():
            self.assertEqual(self.client.get(self.url, {**params, key: value}).data["count"], 0)
        self.assertEqual(self.client.get(self.url, dict(params, start="2026-12-27")).status_code, 400)

    def test_pagination(self):
        self.client.force_authenticate(self.admin)
        AuditLog.objects.bulk_create([AuditLog(module="system", action="login") for _ in range(21)])
        first = self.client.get(self.url).data
        self.assertEqual(first["pages"], 2)
        self.assertEqual(len(first["results"]), 20)
        self.assertEqual(self.client.get(self.url, {"page": 2}).data["results"][0]["id"], AuditLog.objects.last().pk)
