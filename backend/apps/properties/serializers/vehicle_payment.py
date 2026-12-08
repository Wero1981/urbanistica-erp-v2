from rest_framework import serializers
from ..models import VehiclePayment


class VehiclePaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = VehiclePayment
        fields = ("id", "method", "bank", "date", "amount", "reference")

    def validate(self, attrs):
        if attrs.get("method") == VehiclePayment.Method.CASH:
            attrs["bank"] = ""
        elif not attrs.get("bank", "").strip():
            raise serializers.ValidationError({"bank": "Indique el banco para este método de pago."})
        return attrs
