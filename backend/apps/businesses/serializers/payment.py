"""Serialización de pagos de utilidades."""

from pathlib import Path
from decimal import Decimal

from rest_framework import serializers

from apps.companies.services.documents import validate_document

from ..models import Payment


class PaymentSerializer(serializers.ModelSerializer):

    amount = serializers.DecimalField(
        max_digits=16,
        decimal_places=2,
        min_value=Decimal(".01"),
    )

    receipt = serializers.FileField(
        write_only=True,
        required=False,
    )

    receipt_name = serializers.SerializerMethodField()

    def get_receipt_name(self, obj):
        return Path(obj.receipt.name).name if obj.receipt else ""

    def validate_receipt(self, value):
        validate_document(value)
        return value

    class Meta:
        model = Payment

        fields = (
            "id",
            "date",
            "amount",
            "reference",
            "receipt",
            "receipt_name",
            "request_id",
        )

        extra_kwargs = {
            "request_id": {"required": True},
        }

        validators = []
