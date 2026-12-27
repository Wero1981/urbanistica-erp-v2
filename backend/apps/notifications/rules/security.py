from datetime import timedelta

from django.db.models import Count
from django.utils import timezone

from apps.accounts.models import SessionAccess
from apps.accounts.services.session_access import WINDOW
from apps.audit.models import AuditLog


def evaluate(rules, emit, now):
    # La alerta avisa al administrador sin intervenir en la política de bloqueo.
    for action, code, field in (
        (AuditLog.Action.LOGIN_FAILED, "SECURITY_LOGIN_FAILED", "ip_address"),
        (AuditLog.Action.ACCESS_DENIED, "SECURITY_ACCESS_DENIED", "user_id"),
    ):
        rule = rules.get(code)
        if not rule or not rule.threshold:
            continue
        groups = (AuditLog.objects.filter(action=action, created_at__gte=now - WINDOW)
                  .exclude(**{field: None}).order_by().values(field).annotate(total=Count("pk"))
                  .filter(total__gte=rule.threshold))
        for group in groups:
            source = group[field]
            label = f"IP {source}" if field == "ip_address" else f"Usuario #{source}"
            emit(code, rule, f"{label} · {group['total']} intentos en 5 minutos", identifier=str(source))

    since = now - timedelta(days=1)
    for log in AuditLog.objects.filter(action=AuditLog.Action.PERMISSION_CHANGE, created_at__gte=since):
        emit("SECURITY_PERMISSION", log, f"Evento de auditoría #{log.pk}")
    for session in SessionAccess.objects.filter(preventive=True, revoked_at__gte=since):
        emit("SECURITY_LOGOUT", session, timezone.localtime(session.revoked_at).strftime("%d/%m/%Y %H:%M"),
             identifier=session.revoked_at.isoformat())
