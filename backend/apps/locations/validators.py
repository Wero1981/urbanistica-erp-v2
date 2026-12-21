"""Validación de códigos postales de captura; conserva ceros iniciales."""
import re
from rest_framework import serializers


def validate_postal_code(value):
    if value and not re.fullmatch(r"[0-9]{5}", value):
        raise serializers.ValidationError("El código postal debe contener cinco dígitos.")
    return value
