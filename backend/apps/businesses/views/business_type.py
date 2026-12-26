""" "Consulta del catalogo de tipos de negocios."""

from rest_framework import viewsets

from apps.properties.permissions import PropertyPermission

from ..models import BusinessType
from ..serializers import BusinessTypeSerializer


class BusinessTypeViewSet(viewsets.ReadOnlyModelViewSet):
    """Vista para el catalogo de tipos de negocios."""

    permission_classes = [PropertyPermission]
    permission_module = "negocios"
    serializer_class = BusinessTypeSerializer

    queryset = BusinessType.objects.filter(
        is_active=True,
    ).order_by("name")
