"""Persistencia real de bloques, archivos privados y aislamiento empresarial."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Role, User
from apps.companies.models import Company
from apps.properties.models import Asset, Property, PropertyDocument, PropertyPayment, PropertyType
from apps.properties.services.documents import PropertyDocumentStorage


class PropertyDetailsAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        role = Role.objects.create(code=Role.ADMINISTRADOR)
        cls.user = User.objects.create_user(username="details-admin", email="details-admin@example.test", role=role)
        cls.company = Company.objects.create(name="Empresa uno", prefix="URBA")
        cls.other_company = Company.objects.create(name="Empresa dos", prefix="OTHER")
        cls.kind = PropertyType.objects.get(prefix="RANCH")

    def setUp(self):
        self.directory = TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.settings_override = override_settings(PROPERTY_DOCUMENT_ROOT=self.directory.name)
        self.settings_override.enable()
        self.addCleanup(self.settings_override.disable)
        field = PropertyDocument._meta.get_field("file")
        old_storage = field.storage
        field.storage = PropertyDocumentStorage()
        self.addCleanup(setattr, field, "storage", old_storage)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(self.user)}",
            HTTP_X_COMPANY_ID=str(self.company.pk),
        )
        self.url = "/api/properties/properties/"

    def payment(self, **changes):
        return dict(id=str(uuid4()), method="transfer", bank="Banco de prueba", date="2026-01-20", amount="1250.50", **changes)

    def payload(self):
        return {
            "asset": {"name": "Rancho prueba", "description": "Descripción"},
            "property_type": self.kind.pk,
            "physical_details": "Patio\nBodega", "postal_code": "06000",
            "cadastral_key": "CAT-123", "acquisition_date": "2026-01-15",
            "seller": "Vendedor de prueba", "initial_value": "500000.25",
            "deed_number": "ESC-123", "public_registry": "Folio 456",
            "notary_number": "12", "notary_name": "Notario de prueba",
            "payments": [self.payment()],
        }

    def file(self, name="documento.pdf", content=b"%PDF-1.4\nprueba\n%%EOF"):
        return SimpleUploadedFile(name, content, content_type="application/pdf")

    def create(self, documents=True):
        payload = self.payload()
        files = {}
        if documents:
            payload["document_changes"] = [
                {"slot": "cadastral_file", "file": "cat"},
                {"slot": "deed_file", "file": "deed"},
                {"slot": f"receipt-{payload['payments'][0]['id']}", "file": "receipt"},
            ]
            files = {key: self.file(f"{key}.pdf") for key in ("cat", "deed", "receipt")}
        response = self.client.post(self.url, {"payload": json.dumps(payload), **files}, format="multipart")
        self.assertEqual(response.status_code, 201, response.data)
        return response.data

    def item_url(self, record):
        return f"{self.url}{record['id']}/"

    def download_url(self, record, document):
        return f"{self.item_url(record)}documents/{document['id']}/download/"

    def test_create_reload_and_download_all_documents(self):
        record = self.create()
        loaded = self.client.get(self.item_url(record))
        self.assertEqual(loaded.status_code, 200)
        self.assertEqual(loaded.data, record)
        self.assertEqual(record["asset"]["code"], "URBA-RANCH-0001")
        for key in ("cadastral_key", "acquisition_date", "seller", "initial_value", "deed_number", "public_registry", "notary_number", "notary_name"):
            self.assertEqual(record[key], self.payload()[key])
        self.assertEqual(PropertyPayment.objects.get().amount.as_tuple().exponent, -2)
        self.assertEqual(Property.objects.get().physical_details, "Patio\nBodega")
        self.assertEqual(len(record["documents"]), 3)
        for document in record["documents"]:
            self.assertNotIn("file", document)
            response = self.client.get(self.download_url(record, document))
            self.assertEqual(response.status_code, 200)
            self.assertIn("attachment", response["Content-Disposition"])
            self.assertEqual(b"".join(response.streaming_content), b"%PDF-1.4\nprueba\n%%EOF")
        self.assertEqual(self.client.get(self.url).data["results"][0]["documents"], record["documents"])

    def test_edit_fields_payments_and_replace_document(self):
        record = self.create()
        old = PropertyDocument.objects.get(slot="deed_file")
        old_name, storage = old.file.name, old.file.storage
        payload = self.payload()
        payload.pop("property_type")
        payload.update(cadastral_key="CAT-EDIT", seller="Otro vendedor", acquisition_date="2026-02-01", initial_value="600000.00", deed_number="D2", public_registry="R2", notary_number="20", notary_name="Otro notario")
        payment = dict(record["payments"][0], amount="2000.25", method="cash", bank="Se limpia")
        payload["payments"] = [payment, self.payment()]
        payload["document_changes"] = [{"slot": "deed_file", "file": "scan"}]
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.patch(self.item_url(record), {"payload": json.dumps(payload), "scan": self.file("nueva.pdf", b"%PDF-1.7\nreemplazo")}, format="multipart")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertFalse(storage.exists(old_name))
        loaded = self.client.get(self.item_url(record)).data
        self.assertEqual(loaded["asset"]["code"], record["asset"]["code"])
        for key in ("cadastral_key", "seller", "acquisition_date", "initial_value", "deed_number", "public_registry", "notary_number", "notary_name"):
            self.assertEqual(loaded[key], payload[key])
        self.assertEqual(loaded["payments"][0]["amount"], "2000.25")
        self.assertEqual(loaded["payments"][0]["bank"], "")
        self.assertEqual(len(loaded["payments"]), 2)
        self.assertEqual(len(loaded["documents"]), 3)
        document = next(d for d in loaded["documents"] if d["slot"] == "deed_file")
        response = self.client.get(self.download_url(record, document))
        self.assertEqual(b"".join(response.streaming_content), b"%PDF-1.7\nreemplazo")

    def test_remove_document_and_payment_without_touching_other_documents(self):
        record = self.create()
        deleted = list(PropertyDocument.objects.exclude(slot="deed_file"))
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.patch(self.item_url(record), {"payments": [], "document_changes": [{"slot": "cadastral_file", "file": None}], "acquisition_date": None, "initial_value": None}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["payments"], [])
        self.assertEqual([d["slot"] for d in response.data["documents"]], ["deed_file"])
        for document in deleted:
            self.assertFalse(document.file.storage.exists(document.file.name))
            self.assertEqual(self.client.get(self.download_url(record, {"id": document.pk})).status_code, 404)

    def test_patch_preserves_omitted_payments_and_documents(self):
        record = self.create()
        response = self.client.patch(self.item_url(record), {"seller": "Editado"}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["payments"], record["payments"])
        self.assertEqual(response.data["documents"], record["documents"])

    def test_other_company_cannot_read_edit_or_download(self):
        record = self.create()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(self.user)}", HTTP_X_COMPANY_ID=str(self.other_company.pk))
        self.assertEqual(self.client.get(self.item_url(record)).status_code, 404)
        self.assertEqual(self.client.patch(self.item_url(record), {"seller": "Ajeno"}, format="json").status_code, 404)
        self.assertEqual(self.client.get(self.download_url(record, record["documents"][0])).status_code, 404)
        self.assertEqual(self.client.get(self.url).data["count"], 0)
        payload = self.payload()
        payload["payments"] = record["payments"]
        self.assertEqual(self.client.post(self.url, payload, format="json").status_code, 400)

    def test_document_cannot_be_downloaded_through_another_property(self):
        first, second = self.create(), self.create()
        self.assertEqual(self.client.get(self.download_url(second, first["documents"][0])).status_code, 404)
        self.assertEqual(self.client.patch(self.item_url(second), {"payments": first["payments"]}, format="json").status_code, 400)
        changes = {"document_changes": [{"slot": f"receipt-{first['payments'][0]['id']}", "file": "receipt"}]}
        response = self.client.patch(self.item_url(second), {"payload": json.dumps(changes), "receipt": self.file()}, format="multipart")
        self.assertEqual(response.status_code, 400)

    def test_invalid_payment_and_values_do_not_change_record(self):
        record = self.create()
        invalid = [
            {"initial_value": "-0.01"}, {"initial_value": "1.001"}, {"acquisition_date": "2026-02-30"},
            {"payments": [dict(record["payments"][0], amount="0")]},
            {"payments": [dict(record["payments"][0], amount="1.001")]},
            {"payments": [dict(record["payments"][0], method="unknown")]},
            {"payments": [dict(record["payments"][0], bank=" ")]},
            {"payments": [record["payments"][0], record["payments"][0]]},
            {"payments": [{"id": record["payments"][0]["id"]}]},
            {"property_type": PropertyType.objects.exclude(pk=self.kind.pk).first().pk},
        ]
        for payload in invalid:
            with self.subTest(payload=payload):
                response = self.client.patch(self.item_url(record), {"seller": "No guardar", **payload}, format="json")
                self.assertEqual(response.status_code, 400, response.data)
                self.assertEqual(self.client.get(self.item_url(record)).data, record)

    def test_invalid_file_rolls_back_all_fields_and_payments(self):
        record = self.create()
        payload = {"seller": "No guardar", "payments": [], "document_changes": [{"slot": "deed_file", "file": "bad"}]}
        for file in (self.file("mal.pdf", b"no pdf"), self.file("grande.pdf", b"%PDF-" + b"a" * (10 * 1024 * 1024)), self.file("vacio.pdf", b"")):
            response = self.client.patch(self.item_url(record), {"payload": json.dumps(payload), "bad": file}, format="multipart")
            self.assertEqual(response.status_code, 400, response.data)
            self.assertEqual(self.client.get(self.item_url(record)).data, record)

    def test_storage_failure_rolls_back_database_and_cleans_new_files(self):
        storage = PropertyDocument._meta.get_field("file").storage
        original_save = storage.save
        calls = 0
        def fail_second(*args, **kwargs):
            nonlocal calls
            calls += 1
            if calls == 2:
                raise OSError("Fallo de almacenamiento")
            return original_save(*args, **kwargs)
        with patch.object(storage, "save", side_effect=fail_second):
            with self.assertRaises(OSError):
                self.create()
        self.assertFalse(Asset.objects.exists())
        self.assertFalse(Property.objects.exists())
        self.assertFalse(PropertyPayment.objects.exists())
        self.assertFalse(PropertyDocument.objects.exists())
        self.assertEqual([p for p in Path(self.directory.name).rglob("*") if p.is_file()], [])

    def test_download_requires_authentication_and_respects_existing_read_only_role(self):
        record = self.create()
        url = self.download_url(record, record["documents"][0])
        self.client.credentials()
        self.assertEqual(self.client.get(url).status_code, 401)
        role = Role.objects.create(code=Role.CONSULTA)
        reader = User.objects.create_user(username="reader", email="reader@example.test", role=role)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(reader)}", HTTP_X_COMPANY_ID=str(self.company.pk))
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertTrue(b"".join(response.streaming_content))
        self.assertEqual(self.client.patch(self.item_url(record), {"seller": "No"}, format="json").status_code, 403)
