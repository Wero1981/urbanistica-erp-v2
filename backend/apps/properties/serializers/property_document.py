"""Metadatos públicos; nunca expone rutas privadas del almacenamiento."""
from rest_framework import serializers
from ..models import PropertyDocument


class PropertyDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertyDocument
        fields = ("id", "slot", "name", "size", "uploaded_at")
        read_only_fields = fields
