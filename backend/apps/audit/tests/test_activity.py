from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Role, RoleModulePermission, User
from apps.companies.models import Company
from ..models import AuditLog


class ActivityTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.role = Role.objects.create(code=Role.CONSULTA)
        cls.user = User.objects.create(username="lectora", role=cls.role)
        cls.company = Company.objects.create(name="Ejemplo")
        cls.headers = {"HTTP_X_COMPANY_ID": str(cls.company.pk)}

    def setUp(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(self.user)}")

    def test_selection_navigation_change_and_logout(self):
        other = Company.objects.create(name="Segunda")
        for path in ("select-company", "navigate/datos", "navigate/vehiculos"):
            self.assertEqual(self.client.post(f"/api/audit/{path}/", **self.headers).status_code, 204)
        for path in ("select-company", "logout"):
            self.assertEqual(self.client.post(f"/api/audit/{path}/", HTTP_X_COMPANY_ID=str(other.pk)).status_code, 204)
        events = AuditLog.objects.order_by("pk").values_list("action", "module", "company_name")
        self.assertEqual(list(events), [
            ("select_company", "companies", "Ejemplo"),
            ("navigate", "companies", "Ejemplo"),
            ("navigate", "vehicles", "Ejemplo"),
            ("select_company", "companies", "Segunda"),
            ("logout", "system", "Segunda"),
        ])
        self.assertEqual(AuditLog.objects.filter(user_id=self.user.pk).count(), 5)

    def test_global_events(self):
        self.assertEqual(self.client.post("/api/audit/logout/").status_code, 204)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(self.user)}")
        self.assertEqual(self.client.post("/api/audit/navigate/administracion/").status_code, 403)
        self.user.role = Role.objects.create(code=Role.ADMINISTRADOR)
        self.user.save()
        self.assertEqual(self.client.post("/api/audit/navigate/administracion/").status_code, 204)
        self.assertEqual(AuditLog.objects.filter(company_id=None, success=True).count(), 2)

    def test_reject_invalid_context(self):
        RoleModulePermission.objects.create(role=self.role, module="propiedades", level="none")
        self.assertEqual(self.client.post("/api/audit/navigate/vehiculos/", **self.headers).status_code, 403)
        self.assertEqual(self.client.post("/api/audit/navigate/falso/", **self.headers).status_code, 404)
        self.assertEqual(self.client.post("/api/audit/select-company/").status_code, 400)
        self.company.is_active = False
        self.company.save()
        self.assertEqual(self.client.post("/api/audit/select-company/", **self.headers).status_code, 404)
        self.assertEqual(AuditLog.objects.get().action, "access_denied")

    def test_reject_spoofed_and_anonymous_events(self):
        path = "/api/audit/navigate/datos/"
        response = self.client.post(path, {"action": "delete", "user_id": 99}, format="json", **self.headers)
        self.assertEqual(response.status_code, 400)
        self.client.credentials()
        self.assertEqual(self.client.post(path, **self.headers).status_code, 401)
        self.assertEqual(AuditLog.objects.get().action, "access_denied")
