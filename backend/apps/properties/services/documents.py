"""Archivos privados, validación y coordinación con las transacciones de inmuebles."""
import logging
from pathlib import Path
from uuid import UUID

from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.db import transaction
from django.utils.deconstruct import deconstructible
from rest_framework.exceptions import ValidationError

logger = logging.getLogger(__name__)


@deconstructible
class PropertyDocumentStorage(FileSystemStorage):
    def __init__(self):
        super().__init__(location=getattr(settings, "PROPERTY_DOCUMENT_ROOT", settings.BASE_DIR / "private/property-documents"))

    def url(self, name):
        raise ValueError("Los documentos requieren una descarga autenticada.")


def delete_property_file(storage, name):
    try:
        storage.delete(name)
    except OSError:
        logger.exception("No fue posible limpiar un archivo de inmueble: %s", name)


def schedule_property_file_deletion(document):
    storage, name = document.file.storage, document.file.name
    transaction.on_commit(lambda: delete_property_file(storage, name), robust=True)


def validate_property_document_changes(changes, files, payment_ids):
    """Valida todas las cargas antes de modificar el inmueble o su almacenamiento."""
    if not isinstance(changes, list):
        raise ValidationError({"document_changes": "Debe enviar una lista de documentos."})
    slots, used_files, result = set(), set(), []
    for change in changes:
        if not isinstance(change, dict) or set(change) != {"slot", "file"}:
            raise ValidationError({"document_changes": "Indique slot y file para cada documento."})
        slot, key = change["slot"], change["file"]
        if not isinstance(slot, str) or slot in slots:
            raise ValidationError({"document_changes": "El documento es inválido o está repetido."})
        slots.add(slot)
        payment_id = None
        if slot not in ("cadastral_file", "deed_file"):
            try:
                payment_id = UUID(slot.removeprefix("receipt-"))
            except (ValueError, AttributeError) as exc:
                raise ValidationError({"document_changes": "Tipo de documento inválido."}) from exc
            if slot != f"receipt-{payment_id}" or str(payment_id) not in payment_ids:
                raise ValidationError({"document_changes": "El comprobante no corresponde a un pago del inmueble."})
        upload = None
        if key is not None:
            if not isinstance(key, str) or key not in files or key in used_files or len(files.getlist(key)) != 1:
                raise ValidationError({"document_changes": "No se encontró un archivo único para el documento."})
            used_files.add(key)
            upload = files[key]
            if not 0 < upload.size <= 10 * 1024 * 1024:
                raise ValidationError({"documents": "Cada archivo debe contener datos y no superar 10 MB."})
            signatures = {".pdf": b"%PDF-", ".png": b"\x89PNG\r\n\x1a\n", ".jpg": b"\xff\xd8\xff", ".jpeg": b"\xff\xd8\xff"}
            signature = signatures.get(Path(upload.name).suffix.lower())
            header = upload.read(8)
            upload.seek(0)
            if signature is None or not header.startswith(signature):
                raise ValidationError({"documents": "Seleccione un documento PDF o una imagen PNG/JPG válida."})
        result.append((slot, payment_id, upload))
    if set(files) != used_files:
        raise ValidationError({"documents": "Hay archivos sin asociar a un documento."})
    return result


def save_property_documents(instance, changes, created_files):
    from ..models import PropertyDocument

    for slot, payment_id, upload in changes:
        document = instance.documents.filter(slot=slot).first()
        if document:
            schedule_property_file_deletion(document)
        if upload is None:
            if document:
                document.delete()
            continue
        if document is None:
            document = PropertyDocument(property=instance, slot=slot, payment_id=payment_id)
        document.name = Path(upload.name).name
        document.size = upload.size
        document.file.save(document.name, upload, save=False)
        created_files.append((document.file.storage, document.file.name))
        document.save()
