from pathlib import Path

from rest_framework import serializers

from apps.companies.services.documents import validate_document

from ..models import FinancialMovement


class FinancialMovementSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    kind = serializers.CharField(source="category.kind", read_only=True)
    receipt_name = serializers.SerializerMethodField()

    def get_receipt_name(self, obj):
        return Path(obj.receipt.name).name if obj.receipt else ""

    def validate_receipt(self, value):
        validate_document(value)
        return value

    class Meta:
        model = FinancialMovement
        fields = (
            "id", "category", "category_name", "kind", "property", "date",
            "amount", "description", "reference", "payment_method", "status",
            "recurring", "receipt", "receipt_name", "created_at", "cancelled_at",
        )
        read_only_fields = ("id", "status", "cancelled_at", "created_at")
        extra_kwargs = {"receipt": {"write_only": True}}
