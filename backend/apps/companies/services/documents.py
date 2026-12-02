"""Validación de archivos y lectura de certificados públicos, sin claves privadas."""
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path

from django.conf import settings
from django.core.files.storage import FileSystemStorage, default_storage
from django.utils.deconstruct import deconstructible
from rest_framework.exceptions import ValidationError


@deconstructible
class CompanyDocumentStorage(FileSystemStorage):
    """Almacenamiento fuera de MEDIA_ROOT; descarga mediante API autenticada."""

    def __init__(self):
        super().__init__(location=getattr(settings, "COMPANY_DOCUMENT_ROOT", settings.BASE_DIR / "private/company-documents"))

    def _open(self, name, mode="rb"):
        try:
            return super()._open(name, mode)
        except FileNotFoundError:
            # Conserva acceso a archivos previos sin moverlos ni borrarlos.
            return default_storage.open(name, mode)

    def url(self, name):
        raise ValueError("Los documentos requieren una descarga autenticada.")


def validate_document(file, certificate=False):
    if file.size > 10 * 1024 * 1024:
        raise ValidationError({"file": "El archivo no debe superar 10 MB."})
    content = file.read()
    file.seek(0)
    suffix = Path(file.name).suffix.lower()
    if certificate:
        if suffix != ".cer":
            raise ValidationError({"file": "Seleccione un certificado público .cer."})
        encoding = "DER"
        if content.startswith(b"-----BEGIN CERTIFICATE-----"):
            if not re.fullmatch(rb"-----BEGIN CERTIFICATE-----\s+[A-Za-z0-9+/=\r\n]+-----END CERTIFICATE-----\s*", content):
                raise ValidationError({"file": "El archivo debe contener únicamente un certificado público."})
            encoding = "PEM"
        if encoding == "DER":
            # Exige un único objeto DER, sin contenido anexado.
            if len(content) < 2 or content[0] != 0x30:
                raise ValidationError({"file": "Certificado DER inválido."})
            size = content[1]
            header = 2
            if size & 0x80:
                count = size & 0x7f
                if count == 0 or count > 4 or len(content) < 2 + count:
                    raise ValidationError({"file": "Certificado DER inválido."})
                header += count
                size = int.from_bytes(content[2:header], "big")
            if header + size != len(content):
                raise ValidationError({"file": "El archivo debe contener únicamente un certificado público."})
        try:
            result = subprocess.run(
                ["openssl", "x509", "-inform", encoding, "-noout", "-dates"],
                input=content, capture_output=True, timeout=5, check=True,
                env={"LC_ALL": "C", "PATH": "/usr/bin:/bin"},
            )
            dates = dict(line.split("=", 1) for line in result.stdout.decode("ascii").splitlines())
            return {
                key: datetime.strptime(dates[source], "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
                for key, source in (("valid_from", "notBefore"), ("valid_until", "notAfter"))
            }
        except (subprocess.SubprocessError, OSError, ValueError, KeyError) as exc:
            raise ValidationError({"file": "No fue posible leer el certificado X.509 .cer."}) from exc
    signatures = {".pdf": b"%PDF-", ".png": b"\x89PNG\r\n\x1a\n", ".jpg": b"\xff\xd8\xff", ".jpeg": b"\xff\xd8\xff"}
    if suffix not in signatures or not content.startswith(signatures[suffix]):
        raise ValidationError({"file": "Seleccione un documento PDF o una imagen PNG/JPG válida."})
    return {"valid_from": None, "valid_until": None}
