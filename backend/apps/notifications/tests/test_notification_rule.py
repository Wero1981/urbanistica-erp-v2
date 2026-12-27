from datetime import timedelta

from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.models import Role, RoleModulePermission, User
from apps.audit.models import AuditLog
from apps.companies.models import Company, CompanyAddress, CompanyDocument
from apps.properties.models import Asset, Vehicle
from ..models import Notification, NotificationRead, NotificationRule
from ..services.engine import refresh


class NotificationTests(APITestCase):
    base = "/api/notifications/"

    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create(username="admin", email="a@test.mx", role=Role.objects.create(code="administrador"))
        cls.reader = User.objects.create(username="lector", email="b@test.mx", role=Role.objects.create(code="consulta"))
        cls.company = Company.objects.create(name="Prueba")
        cls.other = Company.objects.create(name="Otra")
        cls.headers = {"HTTP_X_COMPANY_ID": str(cls.company.pk)}
        cls.rule = NotificationRule.objects.get(code="COMPANY_NO_ADDRESS")
        cls.rule.recipient_roles.set([cls.admin.role, cls.reader.role])
        refresh(cls.company.pk)
        refresh(cls.other.pk)
        cls.item = Notification.objects.get(company=cls.company, rule=cls.rule)

    def setUp(self):
        self.client.force_authenticate(self.admin)

    def get(self, suffix=""):
        return self.client.get(self.base + suffix, **self.headers).data

    def test_permissions_and_company_isolation(self):
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.get()["count"], 1)
        self.assertEqual(self.client.get(self.base + "rules/").status_code, 403)
        self.assertEqual(self.client.get(self.base).data["count"], 0)
        other = Notification.objects.get(rule=self.rule, company=self.other)
        self.assertEqual(self.client.post(self.base + f"{other.pk}/read/", **self.headers).status_code, 404)
        RoleModulePermission.objects.create(role=self.reader.role, module="datos", level="none")
        self.assertEqual(self.get()["count"], 0)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(self.base).status_code, 401)

    def test_read_snooze_and_history(self):
        self.assertEqual(self.get("summary/")["unread"], 3)
        path = self.base + f"{self.item.pk}/"
        self.assertEqual(self.client.post(path + "snooze/", {"days": 2}, **self.headers).status_code, 400)
        self.assertEqual(self.client.post(path + "snooze/", {"days": 1}, **self.headers).status_code, 200)
        self.assertEqual(self.get("summary/")["unread"], 2)
        self.assertEqual(self.get("?snoozed=true")["count"], 1)
        NotificationRead.objects.update(snoozed_until=timezone.now() - timedelta(hours=1))
        self.assertEqual(self.client.post(self.base + "read-all/", **self.headers).status_code, 204)
        self.assertEqual(self.get("summary/")["unread"], 0)
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.get("summary/")["unread"], 1)
        with self.captureOnCommitCallbacks(execute=True):
            CompanyAddress.objects.create(company=self.company, is_primary=True)
        self.assertEqual(self.get("history/")["results"][0]["status"], "resolved")
        self.assertEqual(self.get()["count"], 0)

    def test_override_and_audit(self):
        base = self.base + f"companies/{self.company.pk}/rules/"
        url = base + self.rule.code + "/"
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.patch(url, {"is_active": False}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(self.get()["count"], 2)
        self.assertEqual(AuditLog.objects.get().new_values, {"is_active": False})
        self.assertEqual(Notification.objects.filter(company=self.other, resolved_at=None).count(), 3)
        with self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertEqual(self.get()["count"], 3)
        self.assertEqual(self.client.patch(base + "FIEL_EXPIRING/", {"warning_days": 65}).status_code, 400)
        self.assertEqual(self.client.patch(base + "FIEL_EXPIRING/", {"warning_days": 45}).status_code, 200)
        self.assertEqual(self.client.patch(self.base + "rules/FIEL_EXPIRING/", {"info_days": 40}).status_code, 400)

    def test_configuration(self):
        self.assertEqual(len(self.client.get(self.base + "rules/").data), 20)
        url = self.base + "rules/COMPANY_NO_ADDRESS/"
        response = self.client.patch(url, {"recipient_roles": ["administrador"], "frequency": "daily"}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(AuditLog.objects.get().old_values["recipient_roles"], ["administrador", "consulta"])
        self.client.post(self.base + f"{self.item.pk}/read/", **self.headers)
        self.assertEqual(self.get("?module=companies&unread=true")["count"], 1)
        NotificationRead.objects.update(read_at=timezone.now() - timedelta(days=2))
        self.assertEqual(self.get("?module=companies&unread=true")["count"], 2)
        url = self.base + "rules/SECURITY_LOGIN_FAILED/"
        for data in ({"is_active": False}, {"is_protected": False}, {"threshold": 0}, {"recipient_roles": ["consulta"]}):
            self.assertEqual(self.client.patch(url, data, format="json").status_code, 400)

    def test_security(self):
        for _ in range(5):
            AuditLog.objects.create(module="system", action="login_failed", success=False, ip_address="127.0.0.1")
        refresh()
        result = self.client.get(self.base).data["results"]
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["code"], "SECURITY_LOGIN_FAILED")
        self.assertEqual(self.client.post(self.base + str(result[0]["id"]) + "/snooze/", {"days": 1}).status_code, 400)
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.get("?module=security")["count"], 0)

    def test_dates_and_renewal(self):
        now = timezone.now()
        doc = CompanyDocument.objects.create(company=self.company, document_type="fiel", valid_until=now + timedelta(days=15))
        refresh(self.company.pk)
        item = Notification.objects.get(company=self.company, rule__code="FIEL_EXPIRING")
        self.assertEqual(item.priority, "warning")
        doc.valid_until = now - timedelta(days=1)
        doc.save()
        refresh(self.company.pk)
        item.refresh_from_db()
        self.assertEqual(item.priority, "critical")
        CompanyDocument.objects.create(company=self.company, document_type="fiel", valid_until=now + timedelta(days=200))
        refresh(self.company.pk)
        item.refresh_from_db()
        self.assertIsNotNone(item.resolved_at)

    def test_vehicle_and_idempotent_command(self):
        asset = Asset.objects.create(company=self.company, category="vehicle", name="Demo", code="VEH-1")
        Vehicle.objects.create(asset=asset, brand="Marca", model="Modelo")
        for _ in range(2):
            call_command("check_notifications")
        self.assertEqual(self.get("?module=vehicles")["count"], 3)
        asset.status = Asset.Status.INACTIVE
        asset.save()
        refresh(self.company.pk)
        self.assertEqual(self.get("?module=vehicles")["count"], 0)

    def test_document_and_payment(self):
        from apps.properties.models import Property, PropertyDocument, PropertyPayment, PropertyType
        asset = Asset.objects.create(company=self.company, category="property", code="CASA-1")
        kind = PropertyType.objects.create(name="Prueba", code="prueba", prefix="PRUEBA")
        item = Property.objects.create(asset=asset, property_type=kind, initial_value=0)
        payment = PropertyPayment.objects.create(property=item, date=timezone.localdate(), amount=10, method="cash")
        refresh(self.company.pk)
        self.assertEqual(self.get("?module=properties")["count"], 4)
        with self.captureOnCommitCallbacks(execute=True):
            PropertyDocument.objects.create(property=item, slot="deed_file", file="demo.pdf", size=1)
            PropertyDocument.objects.create(property=item, payment=payment, slot="payment", file="demo2.pdf", size=1)
        self.assertEqual(self.get("?module=properties")["count"], 2)

    def test_company_deletion(self):
        from apps.companies.services.company_deletion import build_plan, delete_company
        self.client.post(self.base + "read-all/", **self.headers)
        self.rule.company_settings.create(company=self.company, priority="critical")
        self.company.is_active = False
        self.company.save()
        plan, _, _ = build_plan(self.company, self.admin)
        self.assertEqual(plan["counts"]["Lecturas de alertas"], 3)
        self.assertEqual(plan["counts"]["Configuraciones de alertas"], 1)
        delete_company(self.company, self.admin, dict(token=plan["token"], name="Prueba", confirmation="ELIMINAR"))
        self.assertEqual(Notification.objects.count(), 3)
        self.assertTrue(NotificationRule.objects.filter(pk=self.rule.pk).exists())

    def test_security_events_do_not_expose_session_token(self):
        from apps.accounts.models import SessionAccess
        now = timezone.now()
        with self.captureOnCommitCallbacks(execute=True):
            SessionAccess.objects.create(jti="privado", preventive=True, revoked_at=now, expires_at=now)
            AuditLog.objects.create(module="administration", action="permission_change")
        result = self.client.get(self.base + "?module=security").data
        self.assertEqual(result["count"], 2)
        self.assertNotIn("privado", str(result))

    def test_read_clears_on_escalation(self):
        doc = CompanyDocument.objects.create(company=self.company, document_type="sello",
                                             valid_until=timezone.now() + timedelta(days=27))
        refresh(self.company.pk)
        item = Notification.objects.get(rule__code="SEAL_EXPIRING")
        self.client.post(self.base + f"{item.pk}/snooze/", {"days": 3}, **self.headers)
        doc.valid_until = timezone.now() + timedelta(days=1)
        doc.save()
        refresh(self.company.pk)
        self.assertEqual(self.get("summary/")["critical"], 1)
        self.assertEqual(self.get("?module=documents&unread=true")["count"], 1)
