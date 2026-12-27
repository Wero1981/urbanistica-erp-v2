"""Eventos de interfaz comunicados por una sesión autenticada."""

from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import HasGlobalRole, IsGlobalAdministrator, module_levels
from apps.companies.services.company_context import get_active_company
from ..models import AuditLog
from ..services import record_event
from ..services.denials import DESTINATIONS, record_denial


class DeniedNavigationView(APIView):
    """El navegador solo puede informar rutas conocidas que el rol tiene bloqueadas."""

    permission_classes = (HasGlobalRole,)
    routes = {
        "/administracion": ("administracion", False),
        "/crear-empresa": ("datos", True),
        "/datos": ("datos", False),
        "/datos/editar": ("datos", True),
        "/datos/socios/:id": ("datos", False),
        "/propiedades": ("propiedades", False),
        "/negocios": ("negocios", False),
        "/negocios/nuevo": ("negocios", True),
        "/negocios/:id": ("negocios", False),
        "/finanzas": ("finanzas", False),
        "/finanzas/:id": ("finanzas", False),
        "/reportes": ("reportes", False),
        "/dashboard": ("reportes", False),
        **{f"/propiedades/{section}{suffix}": (section, write)
           for section in ("inmuebles", "vehiculos")
           for suffix, write in (("", False), ("/nuevo", True), ("/:id", False), ("/:id/editar", True))},
    }

    def post(self, request):
        data = request.data
        if not isinstance(data, dict) or set(data) != {"route"} or not isinstance(data["route"], str):
            raise ValidationError({"detail": "Indique únicamente la ruta."})
        route = data["route"]
        if route not in self.routes:
            raise ValidationError({"detail": "Ruta no reconocida."})
        destination, write = self.routes[route]
        if destination == "administracion":
            module = AuditLog.Module.ADMINISTRATION
            allowed = IsGlobalAdministrator().has_permission(request, self)
        else:
            permission, module = DESTINATIONS[destination]
            level = module_levels(request.user.role)[permission]
            allowed = level == "write" or (level == "read" and not write)
        if allowed:
            raise ValidationError({"detail": "El rol tiene acceso a esta ruta."})
        reason = "Sin permiso de captura" if write else "Sin acceso al módulo"
        record_denial(request, module=module, source="Navegador", route=route, reason=reason)
        return Response(status=204)


class ActivityView(APIView):
    permission_classes = (HasGlobalRole,)

    def post(self, request, *, action, destination=None):
        if request.data:
            raise ValidationError({"detail": "Este evento no admite datos adicionales."})

        company = None
        if action == AuditLog.Action.SELECT_COMPANY:
            company = get_active_company(request)
            module = AuditLog.Module.COMPANIES
        elif action == AuditLog.Action.LOGOUT:
            module = AuditLog.Module.SYSTEM
            if request.headers.get("X-Company-ID"):
                company = get_active_company(request)
        elif destination == "administracion":
            if not IsGlobalAdministrator().has_permission(request, self):
                raise PermissionDenied()
            module = AuditLog.Module.ADMINISTRATION
        else:
            if destination not in DESTINATIONS:
                raise NotFound()
            permission, module = DESTINATIONS[destination]
            if module_levels(request.user.role).get(permission) not in ("read", "write"):
                raise PermissionDenied()
            company = get_active_company(request)

        record_event(module=module, action=action, request=request, company=company)
        return Response(status=204)
