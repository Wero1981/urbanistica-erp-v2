from unittest.mock import patch

from rest_framework.test import APITestCase

from apps.accounts.models import Role, User
from apps.companies.models import Company
from ..models import AuditLog


class ChangeAuditTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        roles = {code: Role.objects.create(code=code) for code, _ in Role.ROLE_CHOICES}
        cls.admin = User.objects.create_user(username="ana", role=roles[Role.ADMINISTRADOR])
        cls.company = Company.objects.create(name="Ejemplo", trade_name="Marca")
        cls.url = f"/api/companies/{cls.company.pk}/"

    def setUp(self):
        self.client.force_authenticate(self.admin)

    def test_only_actual_changes(self):
        for _ in range(2):
            response = self.client.patch(self.url, {"trade_name": "Nueva"}, format="json")
            self.assertEqual(response.status_code, 200, response.data)
        event = AuditLog.objects.get(action="update")
        self.assertEqual((event.username, event.company_id), ("ana", self.company.pk))
        self.assertEqual(event.old_values, {"trade_name": "Marca"})
        self.assertEqual(event.new_values, {"trade_name": "Nueva"})

    def test_failed_log_rolls_back_update(self):
        with patch("apps.audit.services.changes.record_event", side_effect=RuntimeError):
            with self.assertRaises(RuntimeError):
                self.client.patch(self.url, {"trade_name": "Cambio"}, format="json")
        self.company.refresh_from_db()
        self.assertEqual(self.company.trade_name, "Marca")
        self.assertFalse(AuditLog.objects.exists())

    def test_deletion_and_failed_confirmation(self):
        self.assertEqual(self.client.delete(self.url).status_code, 204)
        self.assertEqual(AuditLog.objects.get().action, "deactivate")
        token = self.client.get(self.url + "deletion-preview/").data["token"]
        data = {"name": "Incorrecto", "confirmation": "ELIMINAR", "token": token}
        url = self.url + "permanent-delete/"
        self.assertGreaterEqual(self.client.post(url, data, format="json").status_code, 400)
        self.assertFalse(AuditLog.objects.filter(action="delete").exists())
        data["name"] = self.company.name
        self.assertEqual(self.client.post(url, data, format="json").status_code, 204)
        self.assertEqual(AuditLog.objects.get(action="delete").company_id, self.company.pk)

    def test_private_values(self):
        data = {"username": "nuevo", "email": "nuevo@example.test", "role": "consulta",
                "password": "Strong-ERP-Password-94!"}
        response = self.client.post("/api/users/", data, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        url = f"/api/users/{response.data['id']}/"
        changes = {"password": "Changed-Password-921!", "email": "other@example.test"}
        self.assertEqual(self.client.patch(url, changes, format="json").status_code, 200)
        self.assertTrue(AuditLog.objects.filter(action="password_change").exists())
        self.assertIn("email", AuditLog.objects.get(action="update").description)
        events = str(list(AuditLog.objects.values()))
        for value in (data["password"], data["email"], *changes.values(), User.objects.get(username="nuevo").password):
            self.assertNotIn(value, events)

    def test_default_permissions_are_not_changes(self):
        url = "/api/auth/role-permissions/"
        matrix = self.client.get(url).data
        matrix.pop("administrador")
        matrix["consulta"]["datos"] = "none"
        self.assertEqual(self.client.put(url, matrix, format="json").status_code, 200)
        event = AuditLog.objects.get()
        self.assertEqual(event.action, "permission_change")
        self.assertEqual(event.old_values, {"level": "read"})
        self.assertEqual(event.new_values, {"level": "none"})

    def test_vehicle_payments(self):
        headers = {"HTTP_X_COMPANY_ID": str(self.company.pk)}
        url = "/api/properties/vehicles/"
        data = {"brand": "Marca", "model": "Modelo", "payments": [
            {"date": "2026-12-20", "amount": "25.00", "method": "cash", "reference": "privada"}
        ]}
        response = self.client.post(url, data, format="json", **headers)
        self.assertEqual(response.status_code, 201, response.data)
        payment = AuditLog.objects.get(model_name="properties.vehiclepayment")
        self.assertEqual(payment.company_id, self.company.pk)
        self.assertEqual(payment.new_values["amount"], "25.00")
        self.assertNotIn("reference", payment.new_values)
        self.assertEqual(self.client.delete(f"{url}{response.data['id']}/", **headers).status_code, 204)
        self.assertEqual(AuditLog.objects.get(action="deactivate").module, "vehicles")
