"""Registro de rechazos sin copiar URL completas, credenciales o cuerpos HTTP."""

import logging
import re

from django.core.exceptions import ValidationError
from django.db import DatabaseError, transaction
from django.utils.translation import gettext

from apps.accounts.permissions import role_code
from apps.companies.models import Company
from ..models import AuditLog
from .audit import record_event

logger = logging.getLogger(__name__)
Module = AuditLog.Module

DESTINATIONS = {
    "datos": ("datos", Module.COMPANIES),
    "propiedades": ("propiedades", Module.PROPERTIES),
    "inmuebles": ("propiedades", Module.PROPERTIES),
    "vehiculos": ("propiedades", Module.VEHICLES),
    "negocios": ("negocios", Module.BUSINESSES),
    "finanzas": ("finanzas", Module.FINANCE),
    "reportes": ("reportes", Module.REPORTS),
}


def api_module(request, response):
    view = (getattr(response, "renderer_context", None) or {}).get("view")
    permission = getattr(view, "permission_module", None)
    if permission in DESTINATIONS:
        return DESTINATIONS[permission][1]
    path = request.path_info
    if path.startswith(("/api/v1/catalogs/", "/api/system-settings/", "/api/notifications/rules/", "/api/notifications/companies/", "/api/audit/logs/", "/api/audit/connections/", "/api/users/", "/api/auth/role-permissions/")):
        return Module.ADMINISTRATION
    if path.startswith("/api/compan"):
        return Module.COMPANIES
    if path.startswith("/api/properties/vehicles/"):
        return Module.VEHICLES
    if path.startswith("/api/properties/"):
        return Module.PROPERTIES
    return Module.SYSTEM


def api_reason(request, response):
    if response.status_code == 403:
        return "Permisos insuficientes"
    if not request.headers.get("Authorization"):
        return "Sin credenciales"
    data = getattr(response, "data", None)
    if isinstance(data, dict) and data.get("code") in ("preventive_logout", "session_closed"):
        return "Sesión revocada"
    if isinstance(data, dict) and any(
        str(item.get("message")) == gettext("Token is expired")
        for item in data.get("messages", []) if isinstance(item, dict)
    ):
        return "Sesión vencida"
    return "Credenciales no válidas"


def api_route(match):
    # Plantilla del enrutador de Django, nunca los valores enviados en la URL.
    route = re.sub(r"\(\?P<(\w+)>[^)]*\)", r":\1", match.route)
    return "/" + route.replace("^", "").rstrip("$").lstrip("/")


def record_denial(request, *, module, source, route, reason, status=None):
    try:
        with transaction.atomic():
            user = request.user
            role = role_code(user) or "sin rol verificado"
            company = None
            if user.is_authenticated and module not in (Module.ADMINISTRATION, Module.SYSTEM):
                value = request.headers.get("X-Company-ID", "")
                if re.fullmatch(r"[0-9]{1,19}", value) and int(value) <= 2**63 - 1:
                    company = Company.objects.filter(pk=int(value), is_active=True).first()
            method = request.method if request.method in {
                "GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"
            } else "OTRO"
            operation = f"{method} {route} · HTTP {status}" if status else route
            record_event(
                request=request, user=user, company=company, module=module,
                action=AuditLog.Action.ACCESS_DENIED,
                description=f"{source} · {operation} · {reason} · Rol {role}",
            )
    except (DatabaseError, ValidationError):
        logger.error("No se pudo guardar el rechazo de acceso en la bitácora.")
