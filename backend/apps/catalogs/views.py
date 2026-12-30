"""Administración con rutas explícitas y sin borrado físico."""
from rest_framework import mixins, viewsets

from apps.accounts.permissions import IsGlobalAdministrator, ModulePermission
from apps.audit.services.changes import AuditedWriteMixin
from apps.businesses.models import BusinessType
from apps.businesses.serializers import BusinessTypeSerializer, FinancialCategorySerializer
from apps.businesses.services.financial_movement import save_category
from apps.companies.services.company_context import get_active_company
from apps.properties.models import PropertyType
from apps.properties.serializers import PropertyTypeSerializer


class CatalogViewSet(AuditedWriteMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin,
                     mixins.CreateModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    permission_classes = (IsGlobalAdministrator,)
    http_method_names = ("get", "post", "patch", "head", "options")
    lookup_value_regex = "[0-9]+"

    def get_queryset(self):
        rows = super().get_queryset().order_by("name", "pk")
        return rows.select_for_update() if self.action == "partial_update" else rows


class PropertyTypeCatalog(CatalogViewSet):
    queryset = PropertyType.objects.all()
    serializer_class = PropertyTypeSerializer


class BusinessTypeCatalog(CatalogViewSet):
    queryset = BusinessType.objects.all()
    serializer_class = BusinessTypeSerializer


class FinancialCategoryCatalog(CatalogViewSet):
    permission_classes = (ModulePermission,)
    permission_module = "finanzas"
    serializer_class = FinancialCategorySerializer

    def get_queryset(self):
        return get_active_company(self.request).financial_categories.order_by("kind", "name", "pk")

    def perform_create(self, serializer):
        serializer.instance = save_category(get_active_company(self.request), serializer.validated_data)

    def perform_update(self, serializer):
        serializer.instance = save_category(get_active_company(self.request), serializer.validated_data,
                                            serializer.instance.pk)
