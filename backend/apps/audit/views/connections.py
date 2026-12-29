from datetime import datetime, timezone as tz

from django.core.paginator import Paginator
from django.db import transaction
from django.db.models import Count, F
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsGlobalAdministrator
from apps.accounts.services.session_access import lock_session
from apps.companies.services.company_context import get_active_company
from ..models import Connection
from ..services.client import client_ip, device_info


class HeartbeatView(APIView):
    permission_classes = (IsAuthenticated,)

    @transaction.atomic
    def post(self, request):
        if request.data or not request.auth:
            raise ValidationError("La señal solo admite la sesión autenticada.")
        company = get_active_company(request) if request.headers.get("X-Company-ID") else None
        token = request.auth
        # Comparte el bloqueo del cierre para que una señal en vuelo no reabra la sesión.
        if lock_session(token).revoked_at:
            return Response(status=204)
        system, browser = device_info(request)
        Connection.objects.update_or_create(
            jti=token["jti"], user=request.user,
            defaults={"company_id": company.pk if company else None,
                      "company_name": company.name if company else "",
                      "last_seen": timezone.now(), "ip_address": client_ip(request),
                      "operating_system": system, "browser": browser,
                      "started_at": datetime.fromtimestamp(token["iat"], tz.utc)},
        )
        return Response(status=204)


STATES = ("online", "idle", "disconnected")


class ConnectionFilters(serializers.Serializer):
    username = serializers.CharField(max_length=150, required=False, allow_blank=True)
    company = serializers.CharField(max_length=255, required=False, allow_blank=True)
    status = serializers.ChoiceField(STATES, required=False, allow_blank=True)
    page = serializers.IntegerField(min_value=1, default=1)


class ConnectionListView(APIView):
    permission_classes = (IsGlobalAdministrator,)

    def get(self, request):
        form = ConnectionFilters(data=request.query_params)
        form.is_valid(raise_exception=True)
        filters = form.validated_data
        rows = Connection.objects.with_status()
        if filters.get("username"):
            rows = rows.filter(user__username__icontains=filters["username"])
        if filters.get("company"):
            rows = rows.filter(company_name__icontains=filters["company"])
        counts = dict.fromkeys(STATES, 0)
        counts.update({row["status"]: row["total"] for row in rows.values("status").annotate(total=Count("id"))})
        if filters.get("status"):
            rows = rows.filter(status=filters["status"])
        rows = rows.order_by("-last_seen", "id").values(
            "id", "ip_address", "operating_system", "browser", "started_at", "last_seen", "closed_at", "status",
            "company_name", username=F("user__username"),
        )
        page = Paginator(rows, 20).get_page(filters["page"])
        return Response({"counts": counts, "page": page.number, "pages": page.paginator.num_pages,
                         "results": list(page)}, headers={"Cache-Control": "private, no-store"})
