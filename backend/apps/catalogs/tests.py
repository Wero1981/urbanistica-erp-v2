from rest_framework.test import APITestCase

from apps.accounts.models import Role, RoleModulePermission, User
from apps.audit.models import AuditLog
from apps.businesses.models import Business, BusinessType, FinancialCategory
from apps.businesses.services.financial_category import initialize_financial_categories
from apps.companies.models import Company
from apps.properties.models import Asset, Property, PropertyType


class CatalogTests(APITestCase):
    base = "/api/v1/catalogs/"
    properties = base + "property-types/"
    businesses = base + "business-types/"
    categories = base + "financial-categories/"

    @classmethod
    def setUpTestData(cls):
        cls.company = Company.objects.create(name="Empresa A", prefix="A")
        cls.other = Company.objects.create(name="Empresa B", prefix="B")
        cls.admin = User.objects.create_user(username="admin-catalog", email="admin@example.test",
                                             role=Role.objects.create(code=Role.ADMINISTRADOR))
        cls.reader = User.objects.create_user(username="reader", email="reader@example.test",
                                              role=Role.objects.create(code=Role.CONSULTA))

    def setUp(self):
        self.client.force_authenticate(self.admin)

    def test_global_lifecycle(self):
        self.assertTrue(BusinessType.objects.filter(code="hotel").exists())
        data = {"name": "  Venta   directa  ", "code": "venta"}
        result = self.client.post(self.businesses, data)
        self.assertEqual(result.status_code, 201, result.data)
        url = f"{self.businesses}{result.data['id']}/"
        self.assertEqual(result.data["name"], "Venta directa")
        self.assertEqual(self.client.patch(url, {"code": "otro"}).status_code, 400)
        self.assertEqual(self.client.patch(url, {"name": "Otra venta"}).status_code, 200)
        event = AuditLog.objects.get(action="update", model_name="businesses.businesstype")
        self.assertEqual(event.old_values["name"], "Venta directa")
        self.assertEqual(event.new_values["name"], "Otra venta")
        self.assertEqual(event.user_id, self.admin.pk)
        self.assertTrue(event.ip_address)
        self.assertIsNone(event.company_id)
        for active in (False, True):
            self.assertEqual(self.client.patch(url, {"is_active": active}, format="json").data["is_active"], active)
        self.assertEqual(self.client.delete(url).status_code, 405)
        self.assertEqual(self.client.post(self.businesses, {"name": "otra venta", "code": "extra"}).status_code, 400)

    def test_property_history(self):
        kind = PropertyType.objects.get(prefix="BOD")
        asset = Asset.objects.create(company=self.company, name="Bodega", code="A-BOD-0001", category="property")
        item = Property.objects.create(property_type=kind, asset=asset, initial_value=0)
        url = f"{self.properties}{kind.pk}/"
        self.assertEqual(self.client.patch(url, {"prefix": "NEW"}).status_code, 400)
        self.assertEqual(self.client.patch(url, {"is_active": False}, format="json").status_code, 200)
        self.client.credentials(HTTP_X_COMPANY_ID=str(self.company.pk))
        detail = self.client.get(f"/api/properties/properties/{item.pk}/")
        self.assertEqual(detail.data["property_type_name"], kind.name)
        self.assertEqual(detail.data["asset"]["code"], asset.code)
        self.assertEqual(self.client.get(f"/api/properties/types/{kind.pk}/").status_code, 404)
        self.assertEqual(self.client.post("/api/properties/properties/", {
            "asset": {"name": "Nuevo"}, "property_type": kind.pk, "initial_value": 0,
        }, format="json").status_code, 400)

    def test_validation(self):
        valid = {"name": "Mercado", "code": "mercado", "prefix": "MERC"}
        for override in ({"company": 1}, {"name": " "}, {"code": "no válido"}, {"name": "x"*101},
                         {"prefix": "VEH"}, {"prefix": "x!"}, {"prefix": "BOD"}, {"code": "01"}):
            self.assertEqual(self.client.post(self.properties, valid | override).status_code, 400)
        self.assertEqual(self.client.post(self.properties, valid).status_code, 201)

    def test_scope(self):
        self.assertEqual(self.client.get(self.categories).status_code, 400)
        self.client.credentials(HTTP_X_COMPANY_ID=str(self.company.pk))
        data = {"name": "Servicios", "kind": "income"}
        result = self.client.post(self.categories, data)
        self.assertEqual(result.status_code, 201, result.data)
        url = f"{self.categories}{result.data['id']}/"
        event = AuditLog.objects.get(model_name="businesses.financialcategory", action="create")
        self.assertEqual(event.company_id, self.company.pk)
        self.assertEqual(self.client.post(self.categories, data).status_code, 400)
        self.assertEqual(self.client.patch(url, {"kind": "expense"}).status_code, 400)
        self.assertEqual(self.client.patch(url, {"company": self.other.pk}).status_code, 400)
        self.client.credentials(HTTP_X_COMPANY_ID=str(self.other.pk))
        self.assertEqual(self.client.patch(url, {"name": "Intrusión"}).status_code, 404)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.post(self.categories, data).status_code, 201)
        self.other.is_active = False
        self.other.save()
        self.assertEqual(self.client.get(self.categories).status_code, 404)

    def test_finance_editor_and_legacy(self):
        self.admin.role = Role.objects.create(code=Role.CAPTURISTA)
        self.admin.save()
        self.client.credentials(HTTP_X_COMPANY_ID=str(self.company.pk))
        business = Business.objects.create(company=self.company, name="Tienda",
                                           business_type=BusinessType.objects.get(code="commercial"))
        url = f"/api/businesses/{business.pk}/financial-categories/"
        created = self.client.post(url, {"name": "Flete", "kind": "expense"})
        self.assertEqual(created.status_code, 201, created.data)
        detail = f"{self.categories}{created.data['id']}/"
        self.assertEqual(self.client.patch(detail, {"is_active": False}, format="json").status_code, 200)
        self.assertEqual(self.client.get(url).data, [])
        self.assertEqual(self.client.get(url, {"include_inactive": "true"}).data[0]["name"], "Flete")
        self.assertEqual(self.client.patch(detail, {"is_active": True}, format="json").status_code, 200)
        self.assertEqual(self.client.get(url).data[0]["id"], created.data["id"])

    def test_permissions(self):
        self.client.force_authenticate(self.reader)
        self.client.credentials(HTTP_X_COMPANY_ID=str(self.company.pk))
        self.assertEqual(self.client.get(self.properties).status_code, 403)
        self.assertEqual(self.client.get(self.categories).status_code, 200)
        self.assertEqual(self.client.post(self.categories, {"name": "X", "kind": "income"}).status_code, 403)
        RoleModulePermission.objects.create(role=self.reader.role, module="finanzas", level="none")
        self.assertEqual(self.client.get(self.categories).status_code, 403)

    def test_legacy_cannot_bypass(self):
        self.client.credentials(HTTP_X_COMPANY_ID=str(self.company.pk))
        kind = PropertyType.objects.get(prefix="CASA")
        url = f"/api/properties/types/{kind.pk}/"
        self.assertEqual(self.client.patch(url, {"code": "house"}).status_code, 400)
        self.admin.role = Role.objects.create(code=Role.CAPTURISTA)
        self.admin.save()
        self.assertEqual(self.client.patch(url, {"name": "Cambio"}).status_code, 403)
        self.assertEqual(self.client.post(self.businesses, {"name": "Cambio", "code": "nuevo"}).status_code, 403)

    def test_business_history(self):
        kind = BusinessType.objects.get(code="hotel")
        record = Business.objects.create(company=self.company, name="Hotel", business_type=kind)
        self.client.patch(f"{self.businesses}{kind.pk}/", {"is_active": False}, format="json")
        self.client.credentials(HTTP_X_COMPANY_ID=str(self.company.pk))
        self.assertEqual(self.client.get(f"/api/businesses/{record.pk}/").data["business_type_name"], kind.name)
        self.assertEqual(self.client.post("/api/businesses/", {"name": "Nuevo", "business_type": kind.pk}).status_code, 400)

    def test_initialization(self):
        initialize_financial_categories(self.company)
        item = self.company.financial_categories.get(name="Gas")
        self.client.credentials(HTTP_X_COMPANY_ID=str(self.company.pk))
        url = f"{self.categories}{item.pk}/"
        self.assertEqual(self.client.patch(url, {"name": "Combustible", "is_active": False}, format="json").status_code, 200)
        self.assertEqual(initialize_financial_categories(self.company), 0)
        item.refresh_from_db()
        self.assertEqual(item.name, "Combustible")
        self.assertFalse(item.is_active)
        self.assertFalse(FinancialCategory.objects.filter(company=self.company, name="Gas").exists())

    def test_no_sepomex(self):
        for name in ("postal-codes", "sepomex", "states", "municipalities", "settlements"):
            self.assertEqual(self.client.get(self.base + name + "/").status_code, 404)
