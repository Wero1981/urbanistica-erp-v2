from pathlib import Path
from tempfile import TemporaryDirectory

from django.core.files.storage import FileSystemStorage
from django.test import SimpleTestCase

from .services.company_deletion import validate_private_file


class PrivateFileSecurityTests(SimpleTestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)

        self.root = Path(temporary.name).resolve() / "private"
        self.root.mkdir()

        self.storage = FileSystemStorage(location=self.root)

        self.outside = self.root.parent / "outside.pdf"
        self.outside.write_bytes(b"protected")

    def test_valid_file(self):
        target = self.root / "document.pdf"
        target.write_bytes(b"test")

        result = validate_private_file(
            self.storage,
            "document.pdf",
        )

        self.assertEqual(result, target.resolve())

    def test_nested_file(self):
        directory = self.root / "documents"
        directory.mkdir()

        target = directory / "document.pdf"
        target.write_bytes(b"test")

        result = validate_private_file(
            self.storage,
            "documents/document.pdf",
        )

        self.assertEqual(result, target.resolve())

    def test_path_traversal(self):
        with self.assertRaises(Exception) as error:
            validate_private_file(
                self.storage,
                "../outside.pdf",
            )

        from django.core.exceptions import SuspiciousFileOperation

        self.assertIsInstance(
            error.exception,
            (ValueError, SuspiciousFileOperation),
        )

        self.assertTrue(self.outside.exists())

    def test_directory_rejected(self):
        directory = self.root / "documents"
        directory.mkdir()

        with self.assertRaises(ValueError):
            validate_private_file(
                self.storage,
                "documents",
            )

    def test_symbolic_link_rejected(self):
        link = self.root / "link.pdf"

        try:
            link.symlink_to(self.outside)
        except (OSError, NotImplementedError):
            self.skipTest("El sistema no permite crear enlaces simbólicos")

        with self.assertRaises(ValueError):
            validate_private_file(
                self.storage,
                "link.pdf",
            )

        self.assertTrue(self.outside.exists())
