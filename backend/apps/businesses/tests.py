"""Flujo de negocio a pago parcial y protección del historial por empresa."""
from decimal import Decimal
from uuid import uuid4
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase
from apps.accounts.models import Role, User
from apps.companies.models import Company, CompanyPartner, Person
from apps.properties.models import Asset, Property, PropertyType
from .models import Business, Participation, Allocation, Distribution, Payment


class BusinessFlowTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.role = Role.objects.create(code="administrador")
        cls.user = User.objects.create_user(username="business-admin", email="admin@business.test", role=cls.role)
        cls.company = Company.objects.create(name="Empresa de prueba")
        cls.other = Company.objects.create(name="Otra empresa")
        cls.partner = CompanyPartner.objects.create(company=cls.company, person=Person.objects.create(first_name="Ana", last_name="López"))
        cls.second = CompanyPartner.objects.create(company=cls.company, person=Person.objects.create(first_name="Luis", last_name="Pérez"))
        cls.foreign = CompanyPartner.objects.create(company=cls.other, person=Person.objects.create(first_name="Ajeno"))
        kind = PropertyType.objects.create(name="Local", code="local")
        cls.property = Property.objects.create(property_type=kind, asset=Asset.objects.create(company=cls.company, name="Local", code="INM-01", category="property"))
        cls.foreign_property = Property.objects.create(property_type=kind, asset=Asset.objects.create(company=cls.other, name="Ajeno", code="INM-01", category="property"))

    def setUp(self):
        self.client.force_authenticate(self.user)
        self.client.credentials(HTTP_X_COMPANY_ID=str(self.company.pk))
        response = self.client.post("/api/businesses/", {"name": "Hotel Central", "activity": "hotel", "properties": [self.property.pk]}, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.business_id = response.data["id"]
        self.url = f"/api/businesses/{self.business_id}/"

    def participation(self, partner=None, percentage="100.00", start="2026-01-01", end=None, **extra):
        payload = {"partner": (partner or self.partner).pk, "percentage": percentage, "start_date": start, **extra}
        if end: payload["end_date"] = end
        return self.client.post(self.url + "participations/", payload, format="multipart")

    def distribution(self, total="1000.00", start="2026-01-01", end="2026-01-31"):
        data = {"period_start": start, "period_end": end, "total": total, "request_id": str(uuid4())}
        preview = self.client.post(self.url + "preview/", data, format="json")
        self.assertEqual(preview.status_code, 200, preview.data)
        data["preview_token"] = preview.data["preview_token"]
        return data, self.client.post(self.url + "distributions/", data, format="json")

    def test_complete_flow_partial_payment_documents_and_relations(self):
        response = self.client.post("/api/company-partners/", {"company": self.company.pk, "person": {"person_type": "fisica", "first_name": "María", "last_name": "García", "rfc": "GAMM900101AA1"}, "ownership_percentage": None}, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        new_partner = CompanyPartner.objects.get(pk=response.data["id"])
        document = self.client.post("/api/company-documents/", {"company": self.company.pk, "partner": new_partner.pk, "document_type": "identificacion", "title": "INE", "file": SimpleUploadedFile("ine.pdf", b"%PDF-1.4 test")}, format="multipart")
        self.assertEqual(document.status_code, 201, document.data)
        p = self.participation(new_partner, "60.00", agreement=SimpleUploadedFile("acuerdo.pdf", b"%PDF-1.4 test"))
        self.assertEqual(p.status_code, 201, p.data)
        self.assertEqual(self.participation(self.second, "40.00").status_code, 201)
        data, response = self.distribution()
        self.assertEqual(response.status_code, 201, response.data)
        allocations = response.data["allocations"]
        allocation = next(a for a in allocations if a["partner"] == new_partner.pk)
        self.assertEqual(allocation["amount"], "600.00")
        payment = {"date": "2026-02-01", "amount": "150.00", "reference": "TRANS-001", "request_id": str(uuid4()), "receipt": SimpleUploadedFile("pago.pdf", b"%PDF-1.4 test")}
        paid = self.client.post(self.url + f"allocations/{allocation['id']}/payments/", payment, format="multipart")
        self.assertEqual(paid.status_code, 201, paid.data)
        fetched = self.client.get(self.url + "distributions/").data[0]
        updated = next(a for a in fetched["allocations"] if a["partner"] == new_partner.pk)
        self.assertEqual((updated["amount"], updated["paid"], updated["balance"]), ("600.00", "150.00", "450.00"))
        self.assertEqual(self.client.post(self.url + "distributions/", data, format="json").status_code, 200)
        payment.pop("receipt")
        self.assertEqual(self.client.post(self.url + f"allocations/{allocation['id']}/payments/", payment, format="multipart").status_code, 200)
        self.assertEqual(Payment.objects.count(), 1)
        receipt = self.client.get(self.url + f"payments/{paid.data['id']}/receipt/")
        self.assertEqual(receipt.status_code, 200)
        self.assertTrue(b"".join(receipt.streaming_content).startswith(b"%PDF-"))
        self.assertEqual(self.client.get("/api/businesses/", {"property": self.property.pk}).data["count"], 1)
        summary = self.client.get("/api/businesses/partner-summary/", {"partner": new_partner.pk})
        self.assertEqual(summary.data[0]["balance"], "450.00")
        self.assertEqual(summary.data[0]["percentage"], "60.00")
        p_id = p.data["id"]
        self.assertEqual(self.client.patch(self.url + f"participations/{p_id}/", {"end_date": "2026-01-31"}, format="json").status_code, 200)
        self.assertEqual(self.participation(new_partner, "50.00", "2026-02-01").status_code, 201)
        self.assertEqual(Allocation.objects.get(pk=allocation["id"]).percentage, Decimal("60.00"))

    def test_rejects_overlapping_validity_and_retains_history(self):
        first = self.participation(end="2026-01-31")
        self.assertEqual(first.status_code, 201)
        self.assertEqual(self.participation(start="2026-01-31").status_code, 400)
        self.assertEqual(self.participation(start="2026-02-01").status_code, 201)
        self.assertEqual(self.participation(self.second, start="2026-02-01", end="2026-01-01").status_code, 400)
        _, result = self.distribution()
        self.assertEqual(result.status_code, 201)
        self.assertEqual(self.client.patch(self.url + f"participations/{first.data['id']}/", {"end_date": "2026-01-30"}, format="json").status_code, 400)
        self.assertEqual(self.participation(self.second, "10.00", "2026-01-01").status_code, 400)
        self.assertEqual(self.client.patch(self.url + f"participations/{first.data['id']}/", {"percentage": "50.00", "end_date": "2026-01-31"}, format="json").status_code, 400)

    def test_requires_one_hundred_percent_and_current_preview(self):
        self.participation(percentage="60.00")
        data, result = self.distribution()
        self.assertEqual(result.status_code, 400)
        self.participation(self.second, "40.00")
        stale = self.client.post(self.url + "distributions/", data, format="json")
        self.assertEqual(stale.status_code, 400)
        self.assertEqual(Distribution.objects.count(), 0)
        self.assertEqual(self.distribution()[1].status_code, 201)
        self.assertEqual(self.client.post(self.url + "preview/", {"period_start": "2026-01-20", "period_end": "2026-02-01", "total": "5.00"}, format="json").status_code, 400)

    def test_rounding_preserves_total(self):
        self.participation(percentage="33.33")
        self.participation(self.second, "66.67")
        _, result = self.distribution("0.01")
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(sum(Decimal(a["amount"]) for a in result.data["allocations"]), Decimal("0.01"))
        self.assertEqual(next(a["amount"] for a in result.data["allocations"] if a["partner"] == self.second.pk), "0.01")

    def test_overpayment_invalid_dates_and_negative_amounts(self):
        self.participation()
        _, distribution = self.distribution()
        allocation_id = distribution.data["allocations"][0]["id"]
        url = self.url + f"allocations/{allocation_id}/payments/"
        for amount, date in [("1000.01", "2026-02-01"), ("-1", "2026-02-01"), ("0", "2026-02-01"), ("50", "2026-01-01")]:
            response = self.client.post(url, {"date": date, "amount": amount, "request_id": str(uuid4())}, format="json")
            self.assertEqual(response.status_code, 400, response.data)
        self.assertEqual(self.client.post(url, {"date": "2026-02-01", "amount": "1000.00", "request_id": str(uuid4())}, format="json").status_code, 201)
        self.assertEqual(self.client.post(url, {"date": "2026-02-01", "amount": "0.01", "request_id": str(uuid4())}, format="json").status_code, 400)

    def test_company_isolation_and_attachments(self):
        self.assertEqual(self.participation(self.foreign).status_code, 400)
        self.assertEqual(self.client.patch(self.url, {"properties": [self.foreign_property.pk]}, format="json").status_code, 400)
        self.assertEqual(self.client.patch(self.url, {"company": self.other.pk}, format="json").status_code, 400)
        self.assertEqual(self.participation(agreement=SimpleUploadedFile("mal.pdf", b"bad" )).status_code, 400)
        response = self.participation(agreement=SimpleUploadedFile("ok.pdf", b"%PDF-1.4"))
        agreement_url = self.url + f"participations/{response.data['id']}/agreement/"
        self.client.credentials(HTTP_X_COMPANY_ID=str(self.other.pk))
        for path in [self.url, self.url + "participations/", self.url + "distributions/", agreement_url]:
            self.assertEqual(self.client.get(path).status_code, 404)
        self.assertEqual(self.client.get("/api/businesses/").data["count"], 0)
        self.client.credentials()
        self.assertEqual(self.client.get("/api/businesses/").status_code, 400)

    def test_read_only_and_capture_permissions(self):
        role = Role.objects.create(code="consulta")
        user = User.objects.create_user(username="reader", email="reader@business.test", role=role)
        self.client.force_authenticate(user)
        self.assertEqual(self.client.get(self.url).status_code, 200)
        self.assertEqual(self.participation().status_code, 403)
        self.assertEqual(self.client.post(self.url + "preview/", {}, format="json").status_code, 403)
        self.assertEqual(self.client.patch(self.url, {"name": "No"}, format="json").status_code, 403)
        role = Role.objects.create(code="capturista")
        user.role = role; user.save()
        self.assertEqual(self.participation().status_code, 201)
        self.assertEqual(self.client.delete(self.url).status_code, 403)
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.delete(self.url).status_code, 405)

    def test_extension_cannot_change_confirmed_participation(self):
        earlier = self.participation(percentage="50.00", start="2025-01-01", end="2025-12-31")
        self.assertEqual(earlier.status_code, 201)
        self.assertEqual(self.participation(self.second, "100.00").status_code, 201)
        self.assertEqual(self.distribution()[1].status_code, 201)
        result = self.client.patch(self.url + f"participations/{earlier.data['id']}/", {"end_date": "2026-01-31"}, format="json")
        self.assertEqual(result.status_code, 400)

    def test_foreign_allocation_and_partner_document_are_rejected(self):
        self.participation()
        _, distribution = self.distribution()
        allocation_id = distribution.data["allocations"][0]["id"]
        another = Business.objects.create(company=self.company, name="Otro negocio", activity="school")
        response = self.client.post(f"/api/businesses/{another.pk}/allocations/{allocation_id}/payments/", {"date": "2026-02-01", "amount": "1.00", "request_id": str(uuid4())}, format="json")
        self.assertEqual(response.status_code, 404)
        response = self.client.post("/api/company-documents/", {"company": self.company.pk, "partner": self.foreign.pk, "document_type": "identificacion", "title": "INE ajena", "file": SimpleUploadedFile("ine.pdf", b"%PDF-1.4")}, format="multipart")
        self.assertEqual(response.status_code, 400)
