from django.db import transaction
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsGlobalAdministrator
from apps.audit.models import AuditLog
from apps.audit.services import audit_snapshot, record_event
from .models import Installation
from .report import system_report


class InstallationName(serializers.Serializer):
    name = serializers.CharField(max_length=120)


class SystemSettingsView(APIView):
    permission_classes = (IsGlobalAdministrator,)

    def get(self, request):
        return Response(system_report(Installation.objects.get(pk=1)), headers={"Cache-Control": "no-store"})

    @transaction.atomic
    def patch(self, request):
        if not isinstance(request.data, dict) or set(request.data) != {"name"}:
            raise serializers.ValidationError({"detail": "Solo se permite el nombre de instalación."})
        if not isinstance(request.data["name"], str):
            raise serializers.ValidationError({"name": "El nombre debe ser texto."})
        form = InstallationName(data=request.data)
        form.is_valid(raise_exception=True)
        installation = Installation.objects.select_for_update().get(pk=1)
        name = form.validated_data["name"]
        if name != installation.name:
            before = audit_snapshot(installation)
            installation.name = name
            installation.save(update_fields=["name"])
            record_event(request=request, module=AuditLog.Module.ADMINISTRATION,
                         action=AuditLog.Action.UPDATE, instance=installation, before=before,
                         description="Cambio de nombre de instalación")
        return Response({"name": name})
