from datetime import timedelta
from unittest.mock import patch

from django.db import DatabaseError
from django.utils import timezone
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Role, RoleModulePermission, User
from apps.companies.models import Company
from ..models import AuditLog


class DeniedAccessTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        role = Role.objects.create(code="consulta")
        cls.user = User.objects.create(username="ana", role=role)
        cls.company = Company.objects.create(name="Empresa")
        cls.headers = {"HTTP_X_COMPANY_ID": str(cls.company.pk)}
        RoleModulePermission.objects.create(role=role, module="finanzas", level="none")

    def setUp(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(self.user)}")

    def test_api_forbidden_sanitized(self):
        response = self.client.patch("/api/users/secreto/?password=clave", {"password": "privado"})
        self.assertEqual(response.status_code, 403)
        event = AuditLog.objects.get()
        self.assertEqual((event.action, event.success, event.user_id), ("access_denied", False, self.user.pk))
        self.assertEqual(event.module, "administration")
        self.assertIn("API · PATCH /api/users/:pk/", event.description)
        self.assertIn("HTTP 403", event.description)
        self.assertIn("consulta", event.description)
        for value in ("secreto", "clave", "privado"):
            self.assertNotIn(value, str(vars(event)))

    def test_api_finance_company(self):
        response = self.client.get("/api/businesses/finance-index/", **self.headers)
        self.assertEqual(response.status_code, 403)
        event = AuditLog.objects.get()
        self.assertEqual((event.module, event.company_id), ("finance", self.company.pk))

    def test_unauthenticated_invalid_expired(self):
        token = AccessToken.for_user(self.user)
        token.set_exp(from_time=timezone.now() - timedelta(hours=1))
        self.client.credentials()
        for value, reason in [("", "Sin credenciales"), ("Bearer incorrecto", "Credenciales no válidas"),
                              (f"Bearer {token}", "Sesión vencida")]:
            response = self.client.get("/api/auth/me/", HTTP_AUTHORIZATION=value)
            self.assertEqual(response.status_code, 401)
            event = AuditLog.objects.first()
            self.assertIn(reason, event.description)
            self.assertIn("HTTP 401", event.description)
            self.assertIsNone(event.user_id)
        self.assertEqual(AuditLog.objects.count(), 3)

    def test_browser_denial(self):
        for route in ("/datos/editar", "/administracion", "/finanzas", "/propiedades/vehiculos/nuevo"):
            self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(self.user)}")
            response = self.client.post("/api/audit/denied/", {"route": route}, format="json", **self.headers)
            self.assertEqual(response.status_code, 204)
            event = AuditLog.objects.first()
            self.assertIn("Navegador", event.description)
            self.assertIn(route, event.description)
            self.assertNotIn("HTTP 403", event.description)
        self.assertEqual(AuditLog.objects.count(), 4)

    def test_browser_rejects_allowed_and_unknown_routes(self):
        for payload in ({"route": "/datos"}, {"route": "/datos?token=secreto"},
                        {"route": "/administracion", "user_id": 8}):
            self.assertEqual(self.client.post("/api/audit/denied/", payload, format="json").status_code, 400)
        self.assertFalse(AuditLog.objects.exists())

    @patch("apps.audit.services.denials.record_event", side_effect=DatabaseError("simulado"))
    def test_error_does_not_replace_rejection(self, mocked):
        with self.assertLogs("apps.audit.services.denials", level="ERROR"):
            self.assertEqual(self.client.get("/api/users/").status_code, 403)
        mocked.assert_called_once()
