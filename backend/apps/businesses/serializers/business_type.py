"""Serializador del catálogo de tipo de negocios"""

from rest_framework import serializers

from ..models import BusinessType


class BusinessTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = BusinessType

        fields = [
            "id",
            "name",
            "code",
            "is_active",
        ]
