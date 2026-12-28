import json
from io import BytesIO, StringIO, TextIOWrapper
from unittest.mock import patch

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase

from apps.accounts.models import Role, User
from apps.accounts.permissions import IsGlobalAdministrator
from apps.audit.models import AuditLog
from apps.companies.models import Company
from .models import Installation


class InitializationTests(TestCase):
    options = dict(installation_name="Oficina", first_name="Ana", last_name="López",
                   username="administracion", email="ana@example.org")
    password = "Fruta-viento-8275!"

    def initialize(self, value=None, **changes):
        output = StringIO()
        with patch("sys.stdin", StringIO((value or self.password) + "\n")):
            call_command("initialize_installation", **{**self.options, **changes},
                         password_stdin=True, stdout=output)
        self.assertNotIn(self.password, output.getvalue())

    def status(self):
        output = StringIO()
        call_command("installation_status", stdout=output)
        return json.loads(output.getvalue())

    def test_initialize_and_repeat(self):
        initial = self.status()
        self.assertFalse(initial["initialized"])
        role = Role.objects.create(code=Role.CONSULTA, description="Conservar")
        self.initialize()
        user = User.objects.get()
        self.assertTrue(user.check_password(self.password))
        self.assertFalse(user.is_staff or user.is_superuser)
        self.assertTrue(IsGlobalAdministrator().has_permission(type("Request", (), {"user": user}), None))
        self.initialize("Otra-contraseña-2901")
        self.assertEqual(User.objects.get().password, user.password)
        self.assertEqual(Role.objects.count(), 3)
        role.refresh_from_db()
        self.assertEqual(role.description, "Conservar")
        self.assertFalse(Company.objects.exists())
        self.assertEqual(AuditLog.objects.filter(model_name="system_settings.installation").count(), 1)
        self.assertEqual(self.status(), {
            "installation_id": initial["installation_id"], "name": "Oficina",
            "roles": dict.fromkeys(dict(Role.ROLE_CHOICES), True),
            "initialized": True, "has_active_admin": True,
        })

    def test_conflicting_retries(self):
        self.initialize()
        for field, value in (("email", "otro@example.org"), ("username", "otro"),
                             ("installation_name", "Otra"), ("last_name", "Otro")):
            with self.assertRaises(CommandError):
                self.initialize(**{field: value})
        self.assertEqual(User.objects.count(), 1)
        self.assertEqual(Installation.objects.get().name, "Oficina")

    def test_never_promote_or_reactivate(self):
        self.initialize()
        for changes in ({"is_active": False}, {"is_active": True, "is_staff": True},
                        {"is_staff": False, "role": Role.objects.get(code=Role.CAPTURISTA)}):
            User.objects.update(**changes)
            before = User.objects.values().get()
            with self.assertRaises(CommandError):
                self.initialize()
            self.assertEqual(User.objects.values().get(), before)
        self.assertFalse(self.status()["initialized"])

    def test_invalid_input(self):
        for value in ("123", "123456789012", "password", "administracion", "\n"):
            with self.assertRaises(CommandError):
                self.initialize(value)
        with self.assertRaises(CommandError):
            self.initialize(email="incorrecto")
        self.assertFalse(User.objects.exists() or Role.objects.exists())

    def test_rollback(self):
        with patch("apps.system_settings.management.commands.initialize_installation.record_event",
                   side_effect=RuntimeError), self.assertRaises(RuntimeError):
            self.initialize()
        self.assertFalse(User.objects.exists() or Role.objects.exists())
        self.assertEqual(Installation.objects.get().name, "")

    def test_confirmation_and_pipe_guard(self):
        with patch("getpass.getpass", side_effect=["uno", "dos"]), self.assertRaises(CommandError):
            call_command("initialize_installation", **self.options)
        with patch("sys.stdin.isatty", return_value=True), self.assertRaises(CommandError):
            call_command("initialize_installation", password_stdin=True, **self.options)

    def test_existing_account_cannot_be_claimed(self):
        user = User.objects.create_user(username="administracion", email="ana@example.org", password=self.password)
        with self.assertRaises(CommandError):
            self.initialize()
        user.refresh_from_db()
        self.assertIsNone(user.role)
        self.assertFalse(Role.objects.exists())
        self.assertFalse(self.status()["initialized"])

    def test_retry_restores_missing_role_without_reading_password(self):
        self.initialize()
        Role.objects.filter(code=Role.CONSULTA).delete()
        self.assertFalse(self.status()["initialized"])
        with patch("getpass.getpass", side_effect=AssertionError):
            call_command("initialize_installation", stdout=StringIO(), **self.options)
        self.assertTrue(self.status()["initialized"])

    def test_utf8_pipe_ignores_console_encoding(self):
        password = "Contraseña-Árbol-908!"
        stream = TextIOWrapper(BytesIO((password + "\r\n").encode("utf-8")), encoding="cp1252")
        with patch("sys.stdin", stream):
            call_command("initialize_installation", password_stdin=True, stdout=StringIO(), **self.options)
        self.assertTrue(User.objects.get().check_password(password))

    def test_existing_admin_completes_partial_installation(self):
        role = Role.objects.create(code=Role.ADMINISTRADOR)
        user = User.objects.create_user(role=role, password=self.password, **{
            key: value for key, value in self.options.items() if key != "installation_name"
        })
        initial = self.status()
        self.assertTrue(initial["has_active_admin"])
        self.assertFalse(initial["initialized"])
        with self.assertRaises(CommandError):
            self.initialize(email="distinto@example.org")
        self.assertEqual(self.status(), initial)
        with patch("getpass.getpass", side_effect=AssertionError):
            call_command("initialize_installation", stdout=StringIO(), **self.options)
        result = self.status()
        self.assertTrue(result["initialized"])
        self.assertEqual(result["installation_id"], initial["installation_id"])
        self.assertEqual(User.objects.get().password, user.password)
        self.assertEqual(result["name"], self.options["installation_name"])

    def test_status_and_initialization_reject_ineligible_admin(self):
        self.initialize()
        original = User.objects.get()
        for changes in ({"is_staff": True}, {"is_superuser": True}, {"is_active": False},
                        {"password": ""}, {"password": "!inutilizable"}):
            with self.subTest(field=next(iter(changes))):
                original.save()
                User.objects.update(**changes)
                status = self.status()
                self.assertFalse(status["has_active_admin"])
                self.assertFalse(status["initialized"])
                with self.assertRaises(CommandError):
                    self.initialize()

    def test_incomplete_or_invalid_pipe_never_writes(self):
        secret = self.password.encode()
        for payload in (b"", b"\n", b"    \n", secret, secret + b"\r", secret + b"\xff\n",
                        secret + b"\xc3", b"\xef\xbb\xbf" + secret + b"\n", secret + b"\x00\n",
                        secret + b"\rtext\n", secret + b"\nother", secret + b"\n\n",
                        b"x" * 4097 + b"\n", b"x" * 17000 + b"\n"):
            with patch("sys.stdin", BytesIO(payload)), self.assertRaises(CommandError) as error:
                call_command("initialize_installation", password_stdin=True, stdout=StringIO(), **self.options)
            self.assertNotIn(self.password, str(error.exception))
        self.assertFalse(User.objects.exists() or Role.objects.exists())
        self.assertEqual(Installation.objects.get().name, "")

    def test_retry_with_explicit_invalid_pipe_is_rejected(self):
        self.initialize()
        before = User.objects.get().password
        with patch("sys.stdin", BytesIO(b"truncated")), self.assertRaises(CommandError):
            call_command("initialize_installation", password_stdin=True, stdout=StringIO(), **self.options)
        self.assertEqual(User.objects.get().password, before)
