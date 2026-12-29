"""Ventana móvil de tres rechazos en cinco minutos por sesión autenticada."""

from datetime import datetime, timedelta, timezone as tz

from django.db import transaction
from django.utils import timezone

from ..models import SessionAccess

WINDOW = timedelta(minutes=5)


def lock_session(token):
    session, _ = SessionAccess.objects.select_for_update().get_or_create(
        jti=token["jti"],
        defaults={"expires_at": datetime.fromtimestamp(token["exp"], tz.utc)},
    )
    return session


@transaction.atomic
def update_session(token, *, logout=False):
    """Serializa los rechazos concurrentes. Devuelve el conteo y si acaba de revocar."""
    session = lock_session(token)
    if session.revoked_at:
        return (3 if session.preventive else 0), False

    now = timezone.now()
    cutoff = now - WINDOW
    if logout:
        count = 0
    elif session.previous_denial and session.previous_denial >= cutoff:
        count = 3
        session.preventive = True
    else:
        count = 2 if session.last_denial and session.last_denial >= cutoff else 1
        session.previous_denial = session.last_denial
        session.last_denial = now

    if logout or session.preventive:
        session.revoked_at = now
    session.save()
    return count, bool(session.revoked_at)
