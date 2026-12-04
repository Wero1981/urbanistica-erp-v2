"""Serializador del catálogo de tipos de inmueble."""

from rest_framework import serializers

from ..models import PropertyType


class PropertyTypeSerializer(serializers.ModelSerializer):
    """Expone tipos activos y permite su administración lógica."""

    class Meta:
        model = PropertyType

        fields = (
            "id",
            "name",
            "code",
            "prefix",
            "is_active",
        )

        read_only_fields = (
            "id",
            "is_active",
        )

    def validate(self, attrs):
        """Impide asociar el catálogo global a una empresa."""

        if "company" in getattr(self, "initial_data", {}):
            raise serializers.ValidationError(
                {
                    "company": (
                        "El catálogo de tipos de inmuebles es global."
                    )
                }
            )

        return attrs
