"""ViewSet del catálogo de tipos de inmueble."""

from rest_framework.permissions import SAFE_METHODS
from rest_framework.viewsets import ModelViewSet

from apps.accounts.permissions import IsGlobalAdministrator

from ..models import PropertyType
from ..permissions import PropertyPermission
from ..serializers import PropertyTypeSerializer
from apps.audit.services.changes import AuditedWriteMixin
from apps.companies.services.company_context import get_active_company


class PropertyTypeViewSet(AuditedWriteMixin, ModelViewSet):
    """Administra tipos activos tras validar la empresa seleccionada."""

    serializer_class = PropertyTypeSerializer
    permission_classes = (PropertyPermission,)

    def get_permissions(self):
        permissions = super().get_permissions()
        if self.request.method not in SAFE_METHODS:
            permissions.append(IsGlobalAdministrator())
        return permissions

    def get_queryset(self):
        get_active_company(self.request)
        rows = PropertyType.objects.filter(is_active=True).order_by("name", "id")
        return rows if self.request.method in SAFE_METHODS else rows.select_for_update()

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=("is_active",))
