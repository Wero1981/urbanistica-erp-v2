from django.utils import timezone

from apps.accounts.services.session_access import update_session
from .models import AuditLog, Connection
from .services import record_event
from .services.denials import api_module, api_reason, api_route, record_denial


class DeniedAccessMiddleware:
    """Une el rechazo de la API y el bloqueo de navegación validado en el servidor."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        match = request.resolver_match
        if not match or not request.path_info.startswith("/api/") or match.url_name == "auth-login":
            return response

        status = response.status_code
        if status in (401, 403):
            reason = api_reason(request, response)
            record_denial(
                request, module=api_module(request, response), source="API",
                route=api_route(match), reason=reason, status=status,
            )
            if status == 401:
                code = getattr(response, "data", {}).get("code")
                response["X-Session-State"] = (
                    "preventive_logout" if code == "preventive_logout" else
                    "expired" if reason == "Sesión vencida" else "invalid"
                )
                return response

        # El POST de aviso ya fue verificado y auditado por DeniedNavigationView.
        # Una notificación secundaria fallida no cuenta como un nuevo intento.
        browser = match.view_name == "audit:denied" and status == 204
        logout = match.view_name == "audit:logout" and status == 204
        api = status == 403 and (match.namespace != "audit" or match.url_name in ("logs", "connections"))
        token = getattr(request, "auth", None)
        if token is None or not (browser or api or logout):
            return response

        count, revoked = update_session(token, logout=logout)
        if revoked:
            Connection.objects.filter(jti=token["jti"], closed_at__isnull=True).update(closed_at=timezone.now())
        if not logout:
            response["X-Access-Attempts"] = str(count)
        if count == 3:
            response["X-Session-State"] = "preventive_logout"
            if revoked:
                record_event(
                    request=request, module=AuditLog.Module.SYSTEM, action=AuditLog.Action.LOGOUT,
                    description="Cierre preventivo por tres accesos denegados en cinco minutos.",
                )
        return response
