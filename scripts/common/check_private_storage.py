#!/usr/bin/env python3

"""Valida el almacenamiento privado sin utilizar documentos reales."""

import os
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

PROJECT_ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = PROJECT_ROOT / "backend"

sys.path.insert(0, str(BACKEND_ROOT))

os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"


def check_storage(label, storage, expected_location):

    print(f"\n===== {label} =====")
    print("DIRECTORIO:", storage.location)

    assert Path(storage.location).resolve() == expected_location.resolve(), (
        "Directorio de almacenamiento incorrecto"
    )

    from django.core.files.base import ContentFile

    content = b"Urbanistica ERP V2 - Prueba de almacenamiento"

    filename = storage.save(
        "test/storage-test.txt",
        ContentFile(content),
    )

    assert storage.exists(filename), "No se guardo el archivo"

    print("ESCRITURA: OK")

    with storage.open(filename, "rb") as file:
        assert file.read() == content, "Contenido incorrecto"

    print("LECTURA: OK")

    try:
        storage.url(filename)
    except ValueError:
        print("URL PUBLICA: BLOQUEADA")
    else:
        raise AssertionError("El almacenamiento permite URLs publicas")

    storage.delete(filename)

    assert not storage.exists(filename), "No se elimino el archivo"

    print("ELIMINACION: OK")
    print("RESULTADO: OK")


def main():

    with TemporaryDirectory(prefix="urbanistica-storage-") as directory:
        private_root = Path(directory)

        os.environ["DJANGO_PRIVATE_ROOT"] = str(private_root)

        import django

        django.setup()

        from django.conf import settings
        from apps.companies.services.documents import CompanyDocumentStorage
        from apps.properties.services.documents import PropertyDocumentStorage

        assert settings.PRIVATE_ROOT == private_root.resolve()

        print("===== ALMACENAMIENTO PRIVADO =====")
        print("PRIVATE ROOT:", settings.PRIVATE_ROOT)

        check_storage(
            "DOCUMENTOS EMPRESARIALES",
            CompanyDocumentStorage(),
            private_root / "company-documents",
        )

        check_storage(
            "DOCUMENTOS DE PROPIEDADES",
            PropertyDocumentStorage(),
            private_root / "property-documents",
        )

    assert not private_root.exists(), "El directorio temporal no fue eliminado"

    print("\nLIMPIEZA TEMPORAL: OK")
    print("\nTODAS LAS VALIDACIONES CORRECTAS")


if __name__ == "__main__":
    main()
