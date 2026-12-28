from pathlib import Path
from tempfile import TemporaryDirectory

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.test import SimpleTestCase
from django.urls import Resolver404, resolve

from config.storage import check_private_roots

from apps.businesses.models import FinancialMovement, Participation, Payment
from apps.companies.models import CompanyDocument
from apps.companies.services.documents import CompanyDocumentStorage
from apps.properties.models import PropertyDocument


class PrivateStorageTests(SimpleTestCase):
    def test_model_destinations(self):
        for model, field, folder in (
            (CompanyDocument, "file", "company-documents"),
            (PropertyDocument, "file", "property-documents"),
            (Participation, "agreement", "company-documents"),
            (Payment, "receipt", "company-documents"),
            (FinancialMovement, "receipt", "company-documents"),
        ):
            with self.subTest(model=model.__name__):
                storage = model._meta.get_field(field).storage
                self.assertEqual(Path(storage.location), settings.PRIVATE_ROOT / folder)
                with self.assertRaises(ValueError):
                    storage.url("document.pdf")

    def test_legacy_fallback_does_not_move_or_overwrite_files(self):
        with TemporaryDirectory() as directory, self.settings(
            MEDIA_ROOT=Path(directory) / "históricos",
            COMPANY_DOCUMENT_ROOT=Path(directory) / "privados" / "company-documents",
        ):
            storage = CompanyDocumentStorage()
            for key in ("companies/1/documents/file.pdf", "businesses/movements/receipt.pdf"):
                default_storage.save(key, ContentFile(b"original"))
                with storage.open(key) as content:
                    self.assertEqual(content.read(), b"original")
                self.assertFalse(storage.exists(key))
                storage.save(key, ContentFile(b"private"))
                with storage.open(key) as content:
                    self.assertEqual(content.read(), b"private")
                with default_storage.open(key) as content:
                    self.assertEqual(content.read(), b"original")

    def test_private_and_legacy_files_have_no_public_routes(self):
        with self.assertRaises(ValueError):
            default_storage.url("companies/1/documents/file.pdf")
        for prefix in ("media", "private", "company-documents", "property-documents", "legacy"):
            with self.assertRaises(Resolver404):
                resolve(f"/{prefix}/companies/1/documents/file.pdf")

    def test_static_root_must_be_separate(self):
        with TemporaryDirectory() as directory:
            root = Path(directory).resolve()
            public = root / "static"
            check_private_roots(public, root / "private", None)
            for unsafe in (root, public, public / "legacy"):
                with self.assertRaises(ImproperlyConfigured):
                    check_private_roots(public, root / "private", unsafe)
