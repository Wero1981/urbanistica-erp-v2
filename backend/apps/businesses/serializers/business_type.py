"""Serializador del catálogo de tipo de negocios"""

from apps.catalogs.serializers import GlobalTypeSerializer

from ..models import BusinessType


class BusinessTypeSerializer(GlobalTypeSerializer):
    class Meta:
        model = BusinessType

        fields = [
            "id",
            "name",
            "code",
            "is_active",
        ]
