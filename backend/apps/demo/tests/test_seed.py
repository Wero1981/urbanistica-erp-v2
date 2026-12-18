"""Pruebas de integración con base y almacenamiento temporales, sin servicios externos."""
from datetime import date
from decimal import Decimal
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.apps import apps
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db.models import Sum
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Role, User
from apps.businesses.models import Business, Distribution, FinancialMovement, Participation, Payment
from apps.companies.models import Company, CompanyDocument, CompanyPartner, CompanyRepresentative, Person
from apps.companies.services.documents import CompanyDocumentStorage
from apps.demo.models import DemoSeed
from apps.demo.seeders.context import snapshot
from apps.demo.seeders.data import periods
from apps.demo.seeders.documents import demo_pdf
from apps.demo.seeders.runner import seed_demo
from apps.locations.models import PostalCode
from apps.properties.models import Property, PropertyDocument, PropertyType, Vehicle
from apps.properties.services.documents import PropertyDocumentStorage


@override_settings(DEMO_SEED_ENABLED=True, PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class DemoSeedTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        role = Role.objects.create(code=Role.ADMINISTRADOR)
        cls.admin = User.objects.create_user(username="demo-admin", email="admin@example.test", role=role, password="Test-demo-927!")
        PostalCode.objects.create(postal_code="01000", settlement="San Ángel", municipality="Álvaro Obregón", state="Ciudad de México")
        PostalCode.objects.create(postal_code="64000", settlement="Centro", municipality="Monterrey", state="Nuevo León")

    def setUp(self):
        self.directory = TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        for model, field_name in ((CompanyDocument, "file"), (PropertyDocument, "file"),
                                  (Participation, "agreement"), (FinancialMovement, "receipt"), (Payment, "receipt")):
            field = model._meta.get_field(field_name)
            original = field.storage
            storage = PropertyDocumentStorage() if model is PropertyDocument else CompanyDocumentStorage()
            storage._location = str(Path(self.directory.name) / model._meta.label_lower)
            field.storage = storage
            self.addCleanup(setattr, field, "storage", original)

    def seed(self, **options):
        return seed_demo(self.admin.username, as_of=date(2026, 12, 18), **options)

    def files(self):
        return sorted(path for path in Path(self.directory.name).rglob("*") if path.is_file())

    def counts(self):
        return {model._meta.label_lower: model.objects.count() for model in apps.get_models()}

    def test_complete_dataset_idempotence_and_api_isolation(self):
        user_before = snapshot(self.admin)
        self.seed()
        self.assertEqual(Company.objects.count(), 2)
        self.assertEqual(Person.objects.count(), 8)
        self.assertEqual(Property.objects.count(), 11)
        self.assertEqual(Vehicle.objects.count(), 4)
        self.assertEqual(Business.objects.count(), 7)
        self.assertEqual(Distribution.objects.count(), 42)
        self.assertEqual(FinancialMovement.objects.count(), 133)
        for prefix, partners, accounts, properties, businesses in (("DEMOENC", 3, 2, 5, 3), ("DEMOALT", 4, 3, 6, 4)):
            company = Company.objects.get(prefix=prefix)
            self.assertEqual(company.partners.count(), partners)
            self.assertEqual(company.bank_accounts.count(), accounts)
            self.assertEqual(Property.objects.filter(asset__company=company).count(), properties)
            self.assertEqual(Business.objects.filter(company=company).count(), businesses)
        enc = Company.objects.get(prefix="DEMOENC")
        alt = Company.objects.get(prefix="DEMOALT")
        self.assertTrue(enc.partners.filter(person=enc.representatives.get().person).exists())
        self.assertFalse(alt.partners.filter(person=alt.representatives.get().person).exists())
        self.assertTrue(any(item.businesses.count() > 1 for item in Property.objects.all()))
        self.assertTrue(any(item.properties.count() > 1 for item in Business.objects.all()))
        for distribution in Distribution.objects.all():
            self.assertEqual(distribution.allocations.aggregate(total=Sum("percentage"))["total"], Decimal("100"))
            self.assertEqual(distribution.allocations.aggregate(total=Sum("amount"))["total"], distribution.total)
        before = self.counts()
        files_before = {str(path): path.read_bytes() for path in self.files()}
        manifest = DemoSeed.objects.get().manifest
        self.assertFalse(self.seed()["created"])
        self.assertEqual(before, self.counts())
        self.assertEqual(manifest, DemoSeed.objects.get().manifest)
        self.assertEqual(files_before, {str(path): path.read_bytes() for path in self.files()})
        self.assertEqual(snapshot(self.admin), user_before)
        client = APIClient()
        response = client.post("/api/auth/login/", {"username": self.admin.username, "password": "Test-demo-927!"})
        self.assertEqual(response.status_code, 200)
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}", HTTP_X_COMPANY_ID=str(enc.pk))
        self.assertEqual(client.get("/api/companies/").data["count"], 2)
        self.assertEqual(client.get("/api/properties/properties/").data["count"], 5)
        foreign = Property.objects.filter(asset__company=alt).first()
        self.assertEqual(client.get(f"/api/properties/properties/{foreign.pk}/").status_code, 404)
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(self.admin)}", HTTP_X_COMPANY_ID=str(alt.pk))
        self.assertEqual(client.get("/api/properties/properties/").data["count"], 6)
        self.assertFalse(CompanyDocument.objects.filter(document_type__in=["fiel", "sello"]).exists())
        for file in self.files():
            self.assertTrue(file.read_bytes().startswith(b"%PDF-1.4"))
            self.assertIn("DEMOSTRACIÓN".encode("cp1252"), file.read_bytes())

    def test_dry_run_rolls_back_every_model_and_never_calls_storage(self):
        before = self.counts()
        with patch.object(CompanyDocumentStorage, "save", side_effect=AssertionError("Escritura prohibida")), \
             patch.object(PropertyDocumentStorage, "save", side_effect=AssertionError("Escritura prohibida")):
            result = self.seed(dry_run=True)
        self.assertTrue(result["dry_run"])
        self.assertEqual(before, self.counts())
        self.assertEqual(self.files(), [])

    def test_company_collision_rolls_back_first_company_and_its_files(self):
        real = Company.objects.create(prefix="DEMOALT", name="Empresa real")
        before = snapshot(real)
        with self.assertRaisesMessage(CommandError, "Colisión"):
            self.seed()
        self.assertEqual(snapshot(real), before)
        self.assertEqual(Company.objects.count(), 1)
        self.assertEqual(Person.objects.count(), 0)
        self.assertFalse(DemoSeed.objects.exists())
        self.assertEqual(self.files(), [])

    def test_person_collision_is_never_adopted(self):
        person = Person.objects.create(first_name="Real", last_name="Existente", email="persona1@demoenc.example.test")
        before = snapshot(person)
        with self.assertRaisesMessage(CommandError, "Colisión"):
            self.seed()
        self.assertEqual(snapshot(person), before)
        self.assertFalse(Company.objects.exists())

    def test_failure_and_keyboard_interrupt_remove_generated_files(self):
        for failure in (RuntimeError("Fallo simulado"), KeyboardInterrupt()):
            with self.subTest(failure=type(failure).__name__):
                with patch("apps.demo.seeders.runner.audit_companies", side_effect=failure):
                    with self.assertRaises(type(failure)):
                        self.seed()
                self.assertFalse(Company.objects.exists())
                self.assertFalse(DemoSeed.objects.exists())
                self.assertEqual(self.files(), [])

    def test_partial_storage_write_is_removed(self):
        original = CompanyDocumentStorage.save
        def fail(storage, name, content, **kwargs):
            original(storage, name, content, **kwargs)
            raise OSError("Fallo después de escribir")
        with patch.object(CompanyDocumentStorage, "save", fail):
            with self.assertRaises(OSError):
                self.seed()
        self.assertEqual(self.files(), [])
        self.assertFalse(Company.objects.exists())

    def test_missing_sepomex_and_inactive_catalog_abort(self):
        PostalCode.objects.all().delete()
        with self.assertRaisesMessage(CommandError, "SEPOMEX"):
            self.seed()
        self.assertFalse(Company.objects.exists())
        PropertyType.objects.filter(code="03").update(is_active=False)
        with self.assertRaisesMessage(CommandError, "catálogo de inmuebles"):
            self.seed()

    def test_requires_explicit_enabled_setting_and_active_global_admin(self):
        with override_settings(DEMO_SEED_ENABLED=False):
            with self.assertRaisesMessage(CommandError, "deshabilitado"):
                self.seed()
        with self.assertRaisesMessage(CommandError, "--admin"):
            seed_demo("no-existe")
        self.admin.is_active = False
        self.admin.save()
        with self.assertRaisesMessage(CommandError, "--admin"):
            self.seed()
        self.admin.is_active = True
        self.admin.role = None
        self.admin.is_superuser = True
        self.admin.save()
        with self.assertRaisesMessage(CommandError, "--admin"):
            self.seed()
        self.assertFalse(Company.objects.exists())

    def test_changed_owned_record_aborts_without_overwriting(self):
        self.seed()
        company = Company.objects.get(prefix="DEMOENC")
        company.notes = "Modificación manual que debe conservarse"
        company.save()
        files = self.files()
        with self.assertRaisesMessage(CommandError, "registro alterado"):
            self.seed()
        company.refresh_from_db()
        self.assertEqual(company.notes, "Modificación manual que debe conservarse")
        self.assertEqual(self.files(), files)

    def test_foreign_addition_inside_demo_aborts(self):
        self.seed()
        company = Company.objects.get(prefix="DEMOENC")
        person = Person.objects.create(first_name="Ajena", last_name="Demostración")
        CompanyRepresentative.objects.create(company=company, person=person)
        with self.assertRaisesMessage(CommandError, "registros ajenos"):
            self.seed()

    def test_changed_file_is_not_replaced(self):
        self.seed()
        path = self.files()[0]
        path.write_bytes(b"Contenido ajeno")
        with self.assertRaisesMessage(CommandError, "archivo alterado"):
            self.seed()
        self.assertEqual(path.read_bytes(), b"Contenido ajeno")

    def test_reference_date_is_frozen(self):
        self.seed()
        with self.assertRaisesMessage(CommandError, "fecha de referencia"):
            seed_demo(self.admin.username, date(2026, 11, 18))
        self.assertFalse(seed_demo(self.admin.username)["created"])

    def test_command_and_period_boundaries(self):
        output = StringIO()
        call_command("seed_demo_urbanistica", admin=self.admin.username, as_of=date(2026, 12, 18), dry_run=True, stdout=output)
        self.assertIn("sin persistencia", output.getvalue())
        self.assertFalse(Company.objects.exists())
        months = periods(date(2024, 3, 15))
        self.assertEqual(months[-1], (date(2024, 2, 1), date(2024, 2, 29)))
        self.assertEqual(months[0][0], date(2023, 9, 1))
        self.assertIn(b"xref", demo_pdf("Prueba"))
