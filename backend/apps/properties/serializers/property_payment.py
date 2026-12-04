"""Contrato de pagos de adquisición; importes decimales sin conversión a flotantes."""
from rest_framework import serializers
from ..models import PropertyPayment


class PropertyPaymentSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField()

    class Meta:
        model = PropertyPayment
        fields = ("id", "method", "bank", "date", "amount")

    def validate(self, attrs):
        missing = {"id", "method", "date", "amount"} - attrs.keys()
        if missing:
            raise serializers.ValidationError({field: "Este campo es obligatorio." for field in sorted(missing)})
        if attrs["method"] == PropertyPayment.Method.CASH:
            attrs["bank"] = ""
        elif not attrs.get("bank", "").strip():
            raise serializers.ValidationError({"bank": "Indique el banco para este método de pago."})
        return attrs
