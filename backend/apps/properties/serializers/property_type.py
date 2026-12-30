from rest_framework import serializers

from apps.catalogs.serializers import GlobalTypeSerializer
from ..models import PropertyType


class PropertyTypeSerializer(GlobalTypeSerializer):
    class Meta:
        model = PropertyType
        fields = ("id", "name", "code", "prefix", "is_active")

    def validate_prefix(self, value):
        if value == "VEH":
            raise serializers.ValidationError("Prefijo reservado para vehículos.")
        return value
