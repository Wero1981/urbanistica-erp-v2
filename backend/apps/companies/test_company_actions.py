from datetime import date
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

from django.core.files.base import ContentFile
from django.core.files.storage import FileSystemStorage
from django.db.models import PROTECT
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Role, User
from apps.businesses.models import (
    Allocation, Business, BusinessType, Distribution, FinancialCategory,
    FinancialMovement, FinancialPeriodClose, Participation, Payment,
)
from apps.demo.models import DemoSeed
from apps.properties.models import (
    Asset, AssetOperation, Property, PropertyDocument, PropertyPayment, PropertySequence,
    PropertyType, Vehicle, VehiclePayment,
)
from .models import (
    Company, CompanyContact, CompanyDocument, CompanyPartner, CompanyRepresentative, Person,
)
from .services.company_deletion import FILE_FIELDS


class CompanyActionTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.users = {
            code: User.objects.create_user(
                username=code, email=f"{code}@example.test", role=Role.objects.create(code=code)
            ) for code, _ in Role.ROLE_CHOICES
        }
        cls.company = Company.objects.create(name="Empresa Ñ", trade_name="Marca", is_active=False)
        cls.url = f"/api/companies/{cls.company.pk}/"

    def authenticate(self, code=Role.ADMINISTRADOR):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(self.users[code])}")

    def preview(self):
        response = self.client.get(self.url + "deletion-preview/")
        self.assertEqual(response.status_code, 200, response.data)
        return response.data

    def delete_permanently(self, name, confirmation="ELIMINAR", token=None):
        if token is None:
            token = self.preview()["token"]
        return self.client.post(self.url + "permanent-delete/", {
            "name": name, "confirmation": confirmation, "token": token,
        }, format="json")

    def test_only_administrator_can_manage_inactive_companies(self):
        for role in (None, Role.CAPTURISTA, Role.CONSULTA):
            if role:
                self.authenticate(role)
            expected = 403 if role else 401
            self.assertEqual(self.client.get("/api/companies/?include_inactive=true").status_code, expected)
            self.assertEqual(self.client.post(self.url + "reactivate/").status_code, expected)
            self.assertEqual(self.client.get(self.url + "deletion-preview/").status_code, expected)
            if role:
                self.authenticate(role)  # El tercer rechazo revocó la sesión anterior.
            self.assertEqual(self.delete_permanently(self.company.name, token="x").status_code, expected)
        self.company.refresh_from_db()
        self.assertFalse(self.company.is_active)

    def test_list_and_reactivate_without_company_context(self):
        self.authenticate()
        self.assertEqual(self.client.get("/api/companies/").data["count"], 0)
        self.assertEqual(self.client.get("/api/companies/?include_inactive=true").data["count"], 1)
        self.assertEqual(self.client.get(self.url + "?include_inactive=true").status_code, 404)
        self.assertEqual(self.client.patch(self.url, {"is_active": True}, format="json").status_code, 404)
        self.assertEqual(self.client.post(self.url + "reactivate/").status_code, 200)
        self.assertEqual(self.client.post(self.url + "reactivate/").status_code, 409)
        self.assertEqual(self.delete_permanently(self.company.name, token="x").status_code, 409)
        self.assertEqual(self.client.get(self.url).status_code, 200)

    def test_exact_name_and_empty_inactive_company(self):
        self.authenticate()
        for name in (None, "", "Marca", "empresa ñ", "Empresa Ñ "):
            self.assertEqual(self.delete_permanently(name).status_code, 400)
        self.assertEqual(self.delete_permanently(self.company.name).status_code, 204)
        self.assertFalse(Company.objects.filter(pk=self.company.pk).exists())

    def test_confirmation_and_snapshot_required(self):
        self.authenticate()
        token = self.preview()["token"]
        self.assertEqual(self.delete_permanently(self.company.name, "eliminar", token).status_code, 400)
        self.assertEqual(self.delete_permanently(self.company.name, token="").status_code, 409)
        contact = CompanyContact.objects.create(company=self.company, name="Contacto", is_active=False)
        self.assertEqual(self.delete_permanently(self.company.name, token=token).status_code, 409)
        contact.refresh_from_db()
        self.assertEqual(self.preview()["counts"]["Contactos"], 1)
        self.assertEqual(self.delete_permanently(self.company.name).status_code, 204)
        self.assertFalse(CompanyContact.objects.exists())

    def test_default_categories_and_soft_delete(self):
        self.authenticate()
        for relation in Company._meta.related_objects:
            self.assertIs(relation.on_delete, PROTECT, relation)
        response = self.client.post("/api/companies/", {"name": "Nueva"}, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        company = Company.objects.get(pk=response.data["id"])
        count = company.financial_categories.count()
        self.assertGreater(count, 0)
        self.url = f"/api/companies/{company.pk}/"
        self.assertEqual(self.client.delete(self.url).status_code, 204)
        self.assertEqual(company.financial_categories.count(), count)
        self.assertEqual(self.preview()["counts"]["Categorías financieras"], count)
        self.assertEqual(self.delete_permanently(company.name).status_code, 204)
        self.assertFalse(FinancialCategory.objects.filter(company=company).exists())

    def temporary_storage(self):
        root = TemporaryDirectory()
        self.addCleanup(root.cleanup)
        storage = FileSystemStorage(location=root.name)
        for model, field in FILE_FIELDS.items():
            self.enterContext(patch.object(model._meta.get_field(field), "storage", storage))
        return storage

    def test_exclusive_records_and_files_only(self):
        self.authenticate()
        storage = self.temporary_storage()
        other = Company.objects.create(name="Otra")
        shared = Person.objects.create(first_name="Compartida")
        exclusive = Person.objects.create(first_name="Exclusiva")
        partner = CompanyPartner.objects.create(company=self.company, person=shared)
        CompanyRepresentative.objects.create(company=other, person=shared, is_active=False)
        CompanyRepresentative.objects.create(company=self.company, person=exclusive)
        for company in (self.company, other):
            CompanyDocument.objects.create(company=company, file="shared.pdf", title="Común", document_type="otro")
        CompanyDocument.objects.create(company=self.company, file="own.pdf", partner=partner, document_type="otro")
        kind = PropertyType.objects.create(name="Local", code="local", prefix="LOC_TEST")
        PropertySequence.objects.create(company=self.company, property_type=kind)
        asset = Asset.objects.create(company=self.company, category="property", code="I", name="Local")
        prop = Property.objects.create(asset=asset, property_type=kind)
        vehicle = Vehicle.objects.create(asset=Asset.objects.create(company=self.company, category="vehicle", code="V"))
        day = date(2024, 1, 1)
        AssetOperation.objects.create(asset=asset, kind="acquisition", date=day, amount=1)
        VehiclePayment.objects.create(vehicle=vehicle, method="cash", amount=1, date=day)
        payment = PropertyPayment.objects.create(property=prop, method="cash", amount=1, date=day)
        PropertyDocument.objects.create(property=prop, payment=payment, file="prop.pdf", slot="receipt", size=1)
        business = Business.objects.create(company=self.company, name="Hotel", business_type=BusinessType.objects.get(code="hotel"))
        business.properties.add(prop)
        participation = Participation.objects.create(business=business, partner=partner, percentage=100, start_date=day, agreement="agreement.pdf")
        category = FinancialCategory.objects.create(company=self.company, name="Renta", kind="income")
        FinancialMovement.objects.create(business=business, category=category, property=prop, date=day,
                                         amount=1, payment_method="cash", receipt="income.pdf")
        FinancialPeriodClose.objects.create(business=business, period_start=day, period_end=day, closed_by=self.users["administrador"])
        distribution = Distribution.objects.create(business=business, period_start=day, period_end=day, total=1, request_id=uuid4())
        allocation = Allocation.objects.create(distribution=distribution, participation=participation, partner=partner,
                                               partner_name="Compartida", percentage=100, amount=1)
        Payment.objects.create(allocation=allocation, date=day, amount=1, receipt="receipt.pdf", request_id=uuid4())
        seed = DemoSeed.objects.create(key="test", as_of=day, administrator=self.users["administrador"], manifest={
            "records": [{"model": "companies.company", "pk": company.pk} for company in (self.company, other)],
            "files": [{"name": "own.pdf"}, {"name": "shared.pdf"}],
        })
        for name in ("own.pdf", "shared.pdf", "agreement.pdf", "prop.pdf", "income.pdf", "receipt.pdf"):
            storage.save(name, ContentFile(b"test"))
        preview = self.preview()
        self.assertEqual(preview["counts"]["Personas exclusivas"], 1)
        self.assertEqual(preview["counts"]["Archivos exclusivos"], 5)
        with self.captureOnCommitCallbacks(execute=True):
            response = self.delete_permanently(self.company.name, token=preview["token"])
            self.assertEqual(response.status_code, 204, response.data)
            self.assertTrue(storage.exists("own.pdf"))
        self.assertEqual(storage.listdir("")[1], ["shared.pdf"])
        self.assertFalse(Company.objects.filter(pk=self.company.pk).exists())
        self.assertFalse(Person.objects.filter(pk=exclusive.pk).exists())
        self.assertTrue(CompanyRepresentative.objects.filter(company=other, person=shared).exists())
        self.assertTrue(CompanyDocument.objects.filter(company=other, file="shared.pdf").exists())
        for model in (Asset, Business, Property, Vehicle, Payment, FinancialMovement, CompanyPartner, PropertyDocument):
            self.assertFalse(model.objects.exists(), model)
        seed.refresh_from_db()
        self.assertEqual(seed.manifest["records"], [{"model": "companies.company", "pk": other.pk}])
        self.assertEqual(seed.manifest["files"], [{"name": "shared.pdf"}])
        self.assertTrue(PropertyType.objects.filter(pk=kind.pk).exists())
        self.assertEqual(User.objects.count(), 3)
        self.assertEqual(Role.objects.count(), 3)

    def test_foreign_dependency_rolls_back_everything(self):
        self.authenticate()
        storage = self.temporary_storage()
        storage.save("keep.pdf", ContentFile(b"test"))
        doc = CompanyDocument.objects.create(company=self.company, file="keep.pdf", document_type="otro")
        partner = CompanyPartner.objects.create(company=self.company, person=Person.objects.create())
        other = Company.objects.create(name="Otra")
        foreign = Business.objects.create(company=other, name="Hotel", business_type=BusinessType.objects.get(code="hotel"))
        Participation.objects.create(business=foreign, partner=partner, percentage=100, start_date=date.today())
        with self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(self.delete_permanently(self.company.name).status_code, 409)
        self.company.refresh_from_db()
        doc.refresh_from_db()
        self.assertTrue(storage.exists("keep.pdf"))
        self.assertTrue(Participation.objects.filter(business=foreign).exists())
