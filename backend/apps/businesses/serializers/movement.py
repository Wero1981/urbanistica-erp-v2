from decimal import Decimal
from rest_framework import serializers
from ..models import FinancialCategory, FinancialMovement, FinancialPeriodClose


class FinancialCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = FinancialCategory
        fields = ("id", "name", "kind", "is_active")
        read_only_fields = ("id",)


class FinancialMovementSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    class Meta:
        model = FinancialMovement
        fields = ("id", "category", "category_name", "property", "date", "amount", "description", "reference", "payment_method", "status", "recurring", "receipt", "created_at", "cancelled_at")
        read_only_fields = ("id", "status", "cancelled_at", "created_at")
        extra_kwargs = {"receipt": {"write_only": True, "required": False}}


class FinancialPeriodCloseSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinancialPeriodClose
        fields = ("id", "period_start", "period_end", "closed_at")
        read_only_fields = ("id", "closed_at")
