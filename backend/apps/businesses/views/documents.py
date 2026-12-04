"""Respuestas HTTP para documentos privados de negocios."""

from pathlib import Path

from django.http import FileResponse
from rest_framework.exceptions import NotFound


def private_download(field):
    """Entrega un documento privado como archivo adjunto."""

    if not field:
        raise NotFound("No hay archivo adjunto.")

    try:
        stream = field.open("rb")
    except FileNotFoundError as exc:
        raise NotFound("El archivo no está disponible.") from exc

    response = FileResponse(
        stream,
        as_attachment=True,
        filename=Path(field.name).name,
    )

    response["Cache-Control"] = "private, no-store"
    response["X-Content-Type-Options"] = "nosniff"

    return response
