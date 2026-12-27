from decimal import Decimal

from django.apps import apps
from django.contrib.auth.models import AnonymousUser
from django.db import transaction
from django.test import RequestFactory, TestCase

from apps.accounts.models import User
from apps.companies.models import Company
from apps.properties.models import Vehicle
from ..models import AuditLog
from ..services import audit_snapshot, record_event
from ..services.audit import _AUDITED_FIELDS


class AuditServiceTests(TestCase):
    def test_snapshot_fields_exist_on_models(self):
        for label, fields in _AUDITED_FIELDS.items():
            with self.subTest(model=label):
                model = apps.get_model(label)
                self.assertEqual(set(audit_snapshot(model())), set(fields))

    def test_request_context_and_connection(self):
        request = RequestFactory().get("/", REMOTE_ADDR="192.0.2.1",
            HTTP_X_FORWARDED_FOR="192.0.2.2", HTTP_USER_AGENT="Chrome/120 token-secreto")
        request.user = User(pk=8, username="ana")
        request.active_company = Company(pk=12, name="Ejemplo")
        event = record_event(request=request, module="companies", action="view",
                             instance=request.active_company)
        event.refresh_from_db()
        self.assertEqual((event.user_id, event.username), (8, "ana"))
        self.assertEqual((event.company_id, event.company_name), (12, "Ejemplo"))
        self.assertEqual((event.model_name, event.object_id), ("companies.company", "12"))
        self.assertEqual((event.ip_address, event.user_agent), ("192.0.2.1", "Chrome"))
        self.assertTrue(event.success)
        self.assertIsNotNone(event.created_at)

    def test_login_without_company(self):
        user = User(pk=1, username="ana")
        event = record_event(user=user, module="system", action="login")
        self.assertEqual(event.username, "ana")
        self.assertIsNone(event.company_id)

    def test_failed_login_never_copies_credentials(self):
        request = RequestFactory().post("/", {"password": "privado"}, REMOTE_ADDR="invalid")
        request.user = AnonymousUser()
        event = record_event(request=request, module="system", action="login_failed")
        self.assertFalse(event.success)
        self.assertIsNone(event.user_id)
        self.assertIsNone(event.ip_address)
        self.assertNotIn("privado", str(vars(event)))

    def test_only_changed_fields_and_no_secrets(self):
        user = User(pk=3, username="ana", password="secreto")
        before = audit_snapshot(user)
        self.assertNotIn("password", before)
        before.update(password="secreto", token="privado", clabe="123")
        user.is_active = False
        event = record_event(module="administration", action="update", instance=user, before=before)
        self.assertEqual(event.old_values, {"is_active": True})
        self.assertEqual(event.new_values, {"is_active": False})

    def test_exact_decimal_values(self):
        vehicle = Vehicle(initial_value=Decimal("101.10"))
        before = audit_snapshot(vehicle)
        vehicle.initial_value = Decimal("202.20")
        event = record_event(module="vehicles", action="update", instance=vehicle, before=before)
        event.refresh_from_db()
        self.assertEqual(event.old_values, {"initial_value": "101.10"})
        self.assertEqual(event.new_values, {"initial_value": "202.20"})

    def test_failed_operation_has_no_unconfirmed_values(self):
        event = record_event(module="companies", action="update", success=False,
                             instance=Company(name="Nuevo"), before={"name": "Anterior"})
        self.assertEqual((event.old_values, event.new_values), ({}, {}))

    def test_invalid_events(self):
        for module, action in [("invalid", "view"), ("system", "invalid")]:
            with self.assertRaises(ValueError):
                record_event(module=module, action=action)
        with self.assertRaises(ValueError):
            record_event(module="system", action="access_denied", success=True)
        self.assertFalse(AuditLog.objects.exists())

    def test_rollback_removes_event(self):
        with transaction.atomic():
            record_event(module="companies", action="delete")
            self.assertEqual(AuditLog.objects.count(), 1)
            transaction.set_rollback(True)
        self.assertFalse(AuditLog.objects.exists())
