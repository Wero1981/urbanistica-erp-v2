"""Auditoría del inicio de sesión sin almacenar credenciales."""

import logging

from django.contrib.auth.models import AnonymousUser
from django.core.exceptions import ValidationError
from django.db import DatabaseError, transaction

from ..models import AuditLog
from .audit import record_event

logger = logging.getLogger(__name__)


def record_login(request, action, user=None):
    # Evita que DRF intente autenticar un JWT anterior al consultar request.user.
    actor = user if user is not None else AnonymousUser()
    try:
        with transaction.atomic():
            record_event(
                module=AuditLog.Module.SYSTEM,
                action=action,
                request=request,
                user=actor,
            )
    except (DatabaseError, ValidationError):
        # Conservar el resultado de autenticación y no exponer la petición en el log.
        logger.error("No se pudo guardar el evento de autenticación %s.", action)
