"""Pruebas del módulo de Negocios.

Valida el registro de negocios, participación de socios,
distribución de utilidades, pagos, documentos e integridad
de la información entre empresas.
"""

from decimal import Decimal
from uuid import uuid4

from django.core.files.uploadedfile import SimpleUploadedFile

from rest_framework.test import APITestCase

from apps.accounts.models import Role, User
from apps.companies.models import Company, CompanyPartner, Person
from apps.properties.models import Asset, Property, PropertyType

from .models import (
    Business,
    BusinessType,
    Participation,
    Allocation,
    Distribution,
    FinancialCategory,
    FinancialMovement,
    Payment,
)


class BusinessFlowTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        """Preparar los registros necesarios para las pruebas."""

        cls.role = Role.objects.create(
            code="administrador",
        )

        cls.user = User.objects.create_user(
            username="business-admin",
            email="admin@business.test",
            role=cls.role,
        )

        # Empresas.
        cls.company = Company.objects.create(
            name="Empresa de prueba",
        )

        cls.other = Company.objects.create(
            name="Otra empresa",
        )

        # Tipos de negocios.
        cls.hotel_type = BusinessType.objects.get(
            code="hotel",
        )

        cls.school_type = BusinessType.objects.get(
            code="school",
        )

        # Socios de la empresa activa.
        cls.partner = CompanyPartner.objects.create(
            company=cls.company,
            person=Person.objects.create(
                first_name="Ana",
                last_name="López",
            ),
        )

        cls.second = CompanyPartner.objects.create(
            company=cls.company,
            person=Person.objects.create(
                first_name="Luis",
                last_name="Pérez",
            ),
        )

        # Socio perteneciente a otra empresa.
        cls.foreign = CompanyPartner.objects.create(
            company=cls.other,
            person=Person.objects.create(
                first_name="Ajeno",
            ),
        )

        # Tipo de inmueble.
        kind = PropertyType.objects.create(
            name="Local",
            code="local",
            prefix="LOC_TEST",
        )

        # Inmueble de la empresa activa.
        cls.property = Property.objects.create(
            property_type=kind,
            asset=Asset.objects.create(
                company=cls.company,
                name="Local",
                code="INM-01",
                category="property",
            ),
        )

        # Inmueble de otra empresa.
        cls.foreign_property = Property.objects.create(
            property_type=kind,
            asset=Asset.objects.create(
                company=cls.other,
                name="Ajeno",
                code="INM-01",
                category="property",
            ),
        )

    def setUp(self):
        """Autenticar al usuario y registrar un negocio."""

        self.client.force_authenticate(self.user)

        self.client.credentials(
            HTTP_X_COMPANY_ID=str(self.company.pk),
        )

        response = self.client.post(
            "/api/businesses/",
            {
                "name": "Hotel Central",
                "business_type": self.hotel_type.pk,
                "properties": [self.property.pk],
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            201,
            response.data,
        )

        self.business_id = response.data["id"]
        self.url = f"/api/businesses/{self.business_id}/"

    # =========================================================
    # MÉTODOS AUXILIARES
    # =========================================================

    def participation(
        self,
        partner=None,
        percentage="100.00",
        start="2026-01-01",
        end=None,
        **extra,
    ):
        """Registrar la participación de un socio."""

        payload = {
            "partner": (partner or self.partner).pk,
            "percentage": percentage,
            "start_date": start,
            **extra,
        }

        if end:
            payload["end_date"] = end

        return self.client.post(
            self.url + "participations/",
            payload,
            format="multipart",
        )

    def movement(self, kind="income", **changes):
        category = FinancialCategory.objects.get(company=self.company, kind=kind)
        return self.client.post(
            self.url + "movements/",
            {
                "category": category.pk,
                "date": "2026-01-15",
                "amount": "1000.00",
                "payment_method": "transfer",
                **changes,
            },
            format="multipart",
        )

    def distribution(
        self,
        total="1000.00",
        start="2026-01-01",
        end="2026-01-31",
    ):
        """Generar y confirmar una distribución de utilidades."""

        data = {
            "period_start": start,
            "period_end": end,
            "total": total,
            "request_id": str(uuid4()),
        }

        FinancialMovement.objects.get_or_create(
            business_id=self.business_id,
            category=FinancialCategory.objects.get(company=self.company, kind="income"),
            date=start,
            defaults={"amount": Decimal(total), "payment_method": "transfer"},
        )

        preview = self.client.post(
            self.url + "preview/",
            data,
            format="json",
        )

        self.assertEqual(
            preview.status_code,
            200,
            preview.data,
        )

        data["preview_token"] = preview.data["preview_token"]

        response = self.client.post(
            self.url + "distributions/",
            data,
            format="json",
        )

        return data, response

    # =========================================================
    # 01. FLUJO COMPLETO DEL NEGOCIO
    # =========================================================

    def test_complete_flow_partial_payment_documents_and_relations(self):
        """Registrar socios, documentos, utilidades y pagos parciales."""

        response = self.client.post(
            "/api/company-partners/",
            {
                "company": self.company.pk,
                "person": {
                    "person_type": "fisica",
                    "first_name": "María",
                    "last_name": "García",
                    "rfc": "GAMM900101AA1",
                },
                "ownership_percentage": None,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            201,
            response.data,
        )

        new_partner = CompanyPartner.objects.get(
            pk=response.data["id"],
        )

        # Registrar documentación del socio.
        document = self.client.post(
            "/api/company-documents/",
            {
                "company": self.company.pk,
                "partner": new_partner.pk,
                "document_type": "identificacion",
                "title": "INE",
                "file": SimpleUploadedFile(
                    "ine.pdf",
                    b"%PDF-1.4 test",
                ),
            },
            format="multipart",
        )

        self.assertEqual(
            document.status_code,
            201,
            document.data,
        )

        # Registrar participaciones.
        participation = self.participation(
            new_partner,
            "60.00",
            agreement=SimpleUploadedFile(
                "acuerdo.pdf",
                b"%PDF-1.4 test",
            ),
        )

        self.assertEqual(
            participation.status_code,
            201,
            participation.data,
        )

        self.assertEqual(
            self.participation(
                self.second,
                "40.00",
            ).status_code,
            201,
        )

        # Distribuir utilidades.
        data, response = self.distribution()

        self.assertEqual(
            response.status_code,
            201,
            response.data,
        )

        allocations = response.data["allocations"]

        allocation = next(
            item for item in allocations if item["partner"] == new_partner.pk
        )

        self.assertEqual(
            allocation["amount"],
            "600.00",
        )

        # Registrar un pago parcial.
        payment = {
            "date": "2026-02-01",
            "amount": "150.00",
            "reference": "TRANS-001",
            "request_id": str(uuid4()),
            "receipt": SimpleUploadedFile(
                "pago.pdf",
                b"%PDF-1.4 test",
            ),
        }

        payment_url = self.url + f"allocations/{allocation['id']}/payments/"

        paid = self.client.post(
            payment_url,
            payment,
            format="multipart",
        )

        self.assertEqual(
            paid.status_code,
            201,
            paid.data,
        )

        # Verificar saldo pendiente.
        fetched = self.client.get(
            self.url + "distributions/",
        ).data[0]

        updated = next(
            item for item in fetched["allocations"] if item["partner"] == new_partner.pk
        )

        self.assertEqual(
            (
                updated["amount"],
                updated["paid"],
                updated["balance"],
            ),
            (
                "600.00",
                "150.00",
                "450.00",
            ),
        )

        # Evitar distribuciones duplicadas.
        self.assertEqual(
            self.client.post(
                self.url + "distributions/",
                data,
                format="json",
            ).status_code,
            200,
        )

        # Evitar pagos duplicados.
        payment.pop("receipt")

        self.assertEqual(
            self.client.post(
                payment_url,
                payment,
                format="multipart",
            ).status_code,
            200,
        )

        self.assertEqual(
            Payment.objects.count(),
            1,
        )

        # Descargar comprobante de pago.
        receipt = self.client.get(
            self.url + f"payments/{paid.data['id']}/receipt/",
        )

        self.assertEqual(
            receipt.status_code,
            200,
        )

        self.assertTrue(
            b"".join(
                receipt.streaming_content,
            ).startswith(b"%PDF-"),
        )

        # Consultar negocios asociados al inmueble.
        response = self.client.get(
            "/api/businesses/",
            {
                "property": self.property.pk,
            },
        )

        self.assertEqual(
            response.data["count"],
            1,
        )

        # Consultar resumen del socio.
        summary = self.client.get(
            "/api/businesses/partner-summary/",
            {
                "partner": new_partner.pk,
            },
        )

        self.assertEqual(
            summary.data[0]["balance"],
            "450.00",
        )

        self.assertEqual(
            summary.data[0]["percentage"],
            "60.00",
        )

        # Cerrar la participación anterior.
        participation_id = participation.data["id"]

        response = self.client.patch(
            self.url + f"participations/{participation_id}/",
            {
                "end_date": "2026-01-31",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        # Registrar una nueva participación.
        self.assertEqual(
            self.participation(
                new_partner,
                "50.00",
                "2026-02-01",
            ).status_code,
            201,
        )

        # Conservar el porcentaje histórico.
        self.assertEqual(
            Allocation.objects.get(
                pk=allocation["id"],
            ).percentage,
            Decimal("60.00"),
        )

    # =========================================================
    # 02. VIGENCIA DE PARTICIPACIONES
    # =========================================================

    def test_rejects_overlapping_validity_and_retains_history(self):
        """Impedir traslapes y modificaciones al historial."""

        first = self.participation(
            end="2026-01-31",
        )

        self.assertEqual(
            first.status_code,
            201,
        )

        self.assertEqual(
            self.participation(
                start="2026-01-31",
            ).status_code,
            400,
        )

        self.assertEqual(
            self.participation(
                start="2026-02-01",
            ).status_code,
            201,
        )

        self.assertEqual(
            self.participation(
                self.second,
                start="2026-02-01",
                end="2026-01-01",
            ).status_code,
            400,
        )

        _, result = self.distribution()

        self.assertEqual(
            result.status_code,
            201,
        )

        participation_url = self.url + f"participations/{first.data['id']}/"

        self.assertEqual(
            self.client.patch(
                participation_url,
                {
                    "end_date": "2026-01-30",
                },
                format="json",
            ).status_code,
            400,
        )

        self.assertEqual(
            self.participation(
                self.second,
                "10.00",
                "2026-01-01",
            ).status_code,
            400,
        )

        self.assertEqual(
            self.client.patch(
                participation_url,
                {
                    "percentage": "50.00",
                    "end_date": "2026-01-31",
                },
                format="json",
            ).status_code,
            400,
        )

    # =========================================================
    # 03. DISTRIBUCIÓN AL 100 POR CIENTO
    # =========================================================

    def test_requires_one_hundred_percent_and_current_preview(self):
        """Exigir el 100 % de participación para distribuir utilidades."""

        self.participation(
            percentage="60.00",
        )

        data, result = self.distribution()

        self.assertEqual(
            result.status_code,
            400,
        )

        self.participation(
            self.second,
            "40.00",
        )

        # Rechazar una vista previa desactualizada.
        stale = self.client.post(
            self.url + "distributions/",
            data,
            format="json",
        )

        self.assertEqual(
            stale.status_code,
            400,
        )

        self.assertEqual(
            Distribution.objects.count(),
            0,
        )

        self.assertEqual(
            self.distribution()[1].status_code,
            201,
        )

        # Impedir periodos de distribución traslapados.
        response = self.client.post(
            self.url + "preview/",
            {
                "period_start": "2026-01-20",
                "period_end": "2026-02-01",
                "total": "5.00",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            400,
        )

    # =========================================================
    # 04. REDONDEO DE UTILIDADES
    # =========================================================

    def test_rounding_preserves_total(self):
        """Garantizar que el redondeo conserve el importe total."""

        self.participation(
            percentage="33.33",
        )

        self.participation(
            self.second,
            "66.67",
        )

        _, result = self.distribution("0.01")

        self.assertEqual(
            result.status_code,
            201,
            result.data,
        )

        allocations = result.data["allocations"]

        total = sum(Decimal(item["amount"]) for item in allocations)

        self.assertEqual(
            total,
            Decimal("0.01"),
        )

        second_amount = next(
            item["amount"] for item in allocations if item["partner"] == self.second.pk
        )

        self.assertEqual(
            second_amount,
            "0.01",
        )

    # =========================================================
    # 05. VALIDACIÓN DE PAGOS
    # =========================================================

    def test_overpayment_invalid_dates_and_negative_amounts(self):
        """Impedir pagos negativos, excesivos o con fechas inválidas."""

        self.participation()

        _, distribution = self.distribution()

        allocation_id = distribution.data["allocations"][0]["id"]

        url = self.url + f"allocations/{allocation_id}/payments/"

        invalid_payments = [
            ("1000.01", "2026-02-01"),
            ("-1", "2026-02-01"),
            ("0", "2026-02-01"),
            ("50", "2026-01-01"),
        ]

        for amount, date in invalid_payments:
            response = self.client.post(
                url,
                {
                    "date": date,
                    "amount": amount,
                    "request_id": str(uuid4()),
                },
                format="json",
            )

            self.assertEqual(
                response.status_code,
                400,
                response.data,
            )

        # Liquidar el importe pendiente.
        response = self.client.post(
            url,
            {
                "date": "2026-02-01",
                "amount": "1000.00",
                "request_id": str(uuid4()),
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            201,
        )

        # Impedir pagos adicionales.
        response = self.client.post(
            url,
            {
                "date": "2026-02-01",
                "amount": "0.01",
                "request_id": str(uuid4()),
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            400,
        )

    # =========================================================
    # 06. AISLAMIENTO ENTRE EMPRESAS
    # =========================================================

    def test_company_isolation_and_attachments(self):
        """Impedir acceso a registros y documentos de otras empresas."""

        self.assertEqual(
            self.participation(
                self.foreign,
            ).status_code,
            400,
        )

        self.assertEqual(
            self.client.patch(
                self.url,
                {
                    "properties": [
                        self.foreign_property.pk,
                    ],
                },
                format="json",
            ).status_code,
            400,
        )

        self.assertEqual(
            self.client.patch(
                self.url,
                {
                    "company": self.other.pk,
                },
                format="json",
            ).status_code,
            400,
        )

        # Rechazar documentos inválidos.
        self.assertEqual(
            self.participation(
                agreement=SimpleUploadedFile(
                    "mal.pdf",
                    b"bad",
                ),
            ).status_code,
            400,
        )

        response = self.participation(
            agreement=SimpleUploadedFile(
                "ok.pdf",
                b"%PDF-1.4",
            ),
        )

        agreement_url = self.url + f"participations/{response.data['id']}/agreement/"

        # Cambiar de empresa activa.
        self.client.credentials(
            HTTP_X_COMPANY_ID=str(self.other.pk),
        )

        protected_paths = [
            self.url,
            self.url + "participations/",
            self.url + "distributions/",
            agreement_url,
        ]

        for path in protected_paths:
            self.assertEqual(
                self.client.get(path).status_code,
                404,
            )

        self.assertEqual(
            self.client.get(
                "/api/businesses/",
            ).data["count"],
            0,
        )

        # Rechazar solicitudes sin empresa activa.
        self.client.credentials()

        self.assertEqual(
            self.client.get(
                "/api/businesses/",
            ).status_code,
            400,
        )

    # =========================================================
    # 07. PERMISOS EXISTENTES
    # =========================================================

    def test_read_only_and_capture_permissions(self):
        """Comprobar los permisos existentes del módulo."""

        role = Role.objects.create(
            code="consulta",
        )

        user = User.objects.create_user(
            username="reader",
            email="reader@business.test",
            role=role,
        )

        self.client.force_authenticate(user)

        self.assertEqual(
            self.client.get(
                self.url,
            ).status_code,
            200,
        )

        self.assertEqual(
            self.participation().status_code,
            403,
        )

        self.assertEqual(
            self.client.post(
                self.url + "preview/",
                {},
                format="json",
            ).status_code,
            403,
        )

        self.assertEqual(
            self.client.patch(
                self.url,
                {
                    "name": "No",
                },
                format="json",
            ).status_code,
            403,
        )

        # Cambiar al rol capturista.
        role = Role.objects.create(
            code="capturista",
        )

        user.role = role
        user.save()

        self.assertEqual(
            self.participation().status_code,
            201,
        )

        self.assertEqual(
            self.client.delete(
                self.url,
            ).status_code,
            403,
        )

        # El administrador tampoco puede eliminar negocios.
        self.client.force_authenticate(self.user)

        self.assertEqual(
            self.client.delete(
                self.url,
            ).status_code,
            405,
        )

    # =========================================================
    # 08. PROTECCIÓN DEL HISTORIAL
    # =========================================================

    def test_extension_cannot_change_confirmed_participation(self):
        """Impedir cambios que afecten distribuciones confirmadas."""

        earlier = self.participation(
            percentage="50.00",
            start="2025-01-01",
            end="2025-12-31",
        )

        self.assertEqual(
            earlier.status_code,
            201,
        )

        self.assertEqual(
            self.participation(
                self.second,
                "100.00",
            ).status_code,
            201,
        )

        self.assertEqual(
            self.distribution()[1].status_code,
            201,
        )

        result = self.client.patch(
            self.url + f"participations/{earlier.data['id']}/",
            {
                "end_date": "2026-01-31",
            },
            format="json",
        )

        self.assertEqual(
            result.status_code,
            400,
        )

    # =========================================================
    # 09. PROTECCIÓN DE PAGOS Y DOCUMENTOS
    # =========================================================

    def test_foreign_allocation_and_partner_document_are_rejected(self):
        """Impedir pagos y documentos asociados a registros ajenos."""

        self.participation()

        _, distribution = self.distribution()

        allocation_id = distribution.data["allocations"][0]["id"]

        # Crear otro negocio utilizando el catálogo dinámico.
        another = Business.objects.create(
            company=self.company,
            name="Otro negocio",
            business_type=self.school_type,
        )

        response = self.client.post(
            (f"/api/businesses/{another.pk}/allocations/{allocation_id}/payments/"),
            {
                "date": "2026-02-01",
                "amount": "1.00",
                "request_id": str(uuid4()),
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            404,
        )

        # Impedir documentos de socios de otras empresas.
        response = self.client.post(
            "/api/company-documents/",
            {
                "company": self.company.pk,
                "partner": self.foreign.pk,
                "document_type": "identificacion",
                "title": "INE ajena",
                "file": SimpleUploadedFile(
                    "ine.pdf",
                    b"%PDF-1.4",
                ),
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            400,
        )

    def test_financial_movements_receipts_and_period_closes(self):
        bad_receipt = SimpleUploadedFile("mal.pdf", b"bad")
        self.assertEqual(self.movement(receipt=bad_receipt).status_code, 400)
        self.assertEqual(self.movement(property=self.foreign_property.pk).status_code, 400)

        category = FinancialCategory.objects.get(company=self.company, kind="expense")
        category_url = self.url + f"financial-categories/{category.pk}/"
        self.assertEqual(self.client.patch(category_url, {"is_active": False}).status_code, 200)
        self.assertEqual(self.movement("expense").status_code, 400)
        self.assertEqual(self.client.patch(category_url, {"is_active": True}).status_code, 200)

        receipt = SimpleUploadedFile("ingreso.pdf", b"%PDF-1.4")
        income = self.movement(receipt=receipt, property=self.property.pk)
        self.assertEqual(income.status_code, 201, income.data)
        self.assertNotIn("receipt", income.data)
        self.assertEqual(income.data["receipt_name"], "ingreso.pdf")
        receipt_url = self.url + f"movements/{income.data['id']}/receipt/"
        download = self.client.get(receipt_url)
        self.assertEqual(download.status_code, 200)
        self.assertEqual(b"".join(download.streaming_content), b"%PDF-1.4")
        self.assertEqual(download["Cache-Control"], "private, no-store")
        self.client.credentials(HTTP_X_COMPANY_ID=str(self.other.pk))
        self.assertEqual(self.client.get(receipt_url).status_code, 404)
        self.client.credentials(HTTP_X_COMPANY_ID=str(self.company.pk))

        expense = self.movement("expense", amount="125.05")
        self.assertEqual(expense.status_code, 201, expense.data)
        self.assertEqual(self.movement(date="2026-02-01", amount="50.00").status_code, 201)
        totals_url = self.url + "financial-summary/"
        totals = self.client.get(totals_url, {"from": "2026-01-01", "to": "2026-01-31"})
        self.assertEqual(totals.data["net"], "874.95")
        self.assertEqual(self.client.get(totals_url, {"from": "invalid"}).status_code, 400)
        with_receipts = self.client.get(self.url + "movements/", {"receipt": "with"})
        self.assertEqual([row["id"] for row in with_receipts.data], [income.data["id"]])

        cancel_url = self.url + f"movements/{expense.data['id']}/cancel/"
        cancelled = self.client.post(cancel_url)
        self.assertEqual(cancelled.data["status"], "cancelled")
        self.assertEqual(self.client.post(cancel_url).data["cancelled_at"], cancelled.data["cancelled_at"])

        close_url = self.url + "period-closes/"
        period = {"period_start": "2026-01-01", "period_end": "2026-01-31"}
        self.assertEqual(self.client.post(close_url, period).status_code, 201)
        self.assertEqual(self.client.post(close_url, {**period, "period_end": "2026-02-01"}).status_code, 400)
        self.assertEqual(self.client.post(close_url, {**period, "period_start": "2026-01-31"}).status_code, 400)
        self.assertEqual(self.movement().status_code, 400)
        self.assertEqual(self.client.post(self.url + f"movements/{income.data['id']}/cancel/").status_code, 400)

    def test_distributions_cannot_exceed_actual_profit(self):
        self.assertEqual(self.participation().status_code, 201)
        income = self.movement()
        self.assertEqual(income.status_code, 201)
        self.assertEqual(self.movement("expense", amount="250.00").status_code, 201)
        data = {
            "period_start": "2026-01-01",
            "period_end": "2026-01-31",
            "total": "750.01",
            "request_id": str(uuid4()),
        }
        self.assertEqual(self.client.post(self.url + "preview/", data).status_code, 400)
        data["total"] = "750.00"
        preview = self.client.post(self.url + "preview/", data)
        self.assertEqual(preview.data["available"], "750.00")
        data["preview_token"] = preview.data["preview_token"]
        expense = self.movement("expense", amount="0.01")
        self.assertEqual(self.client.post(self.url + "distributions/", data).status_code, 400)
        self.client.post(self.url + f"movements/{expense.data['id']}/cancel/")
        distribution = self.client.post(self.url + "distributions/", data)
        self.assertEqual(distribution.status_code, 201, distribution.data)
        self.assertEqual(self.client.post(self.url + "distributions/", data).status_code, 200)
        self.assertEqual(self.movement("expense", amount="0.01").status_code, 400)
        self.assertEqual(self.client.post(self.url + f"movements/{income.data['id']}/cancel/").status_code, 400)
        self.assertEqual(self.client.get(self.url + "financial-summary/").data["pending"], "750.00")

        allocation_id = distribution.data["allocations"][0]["id"]
        payment = self.client.post(
            self.url + f"allocations/{allocation_id}/payments/",
            {"date": "2026-02-01", "amount": "750.00", "request_id": str(uuid4())},
        )
        self.assertEqual(payment.status_code, 201, payment.data)
        totals = self.client.get(self.url + "financial-summary/", {"to": "2026-01-31"}).data
        self.assertEqual(totals["net"], "750.00")
        self.assertEqual(totals["paid"], "750.00")
        self.assertEqual(totals["pending"], "0.00")
