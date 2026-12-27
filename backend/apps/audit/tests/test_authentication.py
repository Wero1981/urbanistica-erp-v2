from unittest.mock import patch

from django.db import DatabaseError
from rest_framework.test import APITestCase

from apps.accounts.models import Role, User
from ..models import AuditLog


class LoginAuditTests(APITestCase):
    url = "/api/auth/login/"
    password = "Clave-ficticia-123!"

    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(
            username="lector", email="lector@example.test", password=cls.password,
            role=Role.objects.create(code=Role.CONSULTA),
        )

    def login(self, password):
        return self.client.post(
            self.url, {"username": self.user.username, "password": password},
            format="json", REMOTE_ADDR="192.0.2.10", HTTP_USER_AGENT="Firefox/123",
            HTTP_AUTHORIZATION="Bearer token-anterior", HTTP_X_COMPANY_ID="99",
        )

    def test_login_records_verified_actor_once(self):
        response = self.login(self.password)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(set(response.data), {"access"})
        self.client.get("/api/auth/me/", HTTP_AUTHORIZATION="Bearer " + response.data["access"])
        event = AuditLog.objects.get()
        self.assertEqual((event.module, event.action, event.success), ("system", "login", True))
        self.assertEqual((event.user_id, event.username), (self.user.pk, self.user.username))
        self.assertIsNone(event.company_id)
        self.assertEqual((event.ip_address, event.user_agent), ("192.0.2.10", "Firefox"))
        self.assertNotIn(response.data["access"], str(vars(event)))
        self.assertNotIn(self.password, str(vars(event)))

    def test_wrong_password_is_not_attributed_to_account_owner(self):
        self.assertEqual(self.login("clave-incorrecta").status_code, 401)
        event = AuditLog.objects.get()
        self.assertEqual((event.action, event.success), ("login_failed", False))
        self.assertIsNone(event.user_id)
        self.assertEqual(event.username, "")
        self.assertNotIn("clave-incorrecta", str(vars(event)))
        self.assertNotIn("token-anterior", str(vars(event)))

    def test_missing_and_malformed_data(self):
        self.assertEqual(self.client.post(self.url, {}, format="json").status_code, 400)
        self.assertEqual(self.client.post(self.url, "{", content_type="application/json").status_code, 400)
        self.assertEqual(AuditLog.objects.filter(action="login_failed", success=False).count(), 2)

    def test_inactive_user(self):
        self.user.is_active = False
        self.user.save()
        self.assertEqual(self.login(self.password).status_code, 401)
        self.assertEqual(AuditLog.objects.get().action, "login_failed")

    def test_missing_role(self):
        self.user.role = None
        self.user.save()
        self.assertEqual(self.login(self.password).status_code, 403)
        event = AuditLog.objects.get()
        self.assertEqual((event.action, event.success), ("access_denied", False))
        self.assertEqual(event.user_id, self.user.pk)

    @patch("apps.audit.services.authentication.record_event", side_effect=DatabaseError("simulado"))
    def test_audit_failure_preserves_login_response(self, mock_event):
        with self.assertLogs("apps.audit.services.authentication", level="ERROR"):
            self.assertEqual(self.login(self.password).status_code, 200)
            self.assertEqual(self.login("otra").status_code, 401)
        self.assertEqual(mock_event.call_count, 2)
