from rest_framework import serializers

from ..models import FinancialCategory


class FinancialCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = FinancialCategory
        fields = ("id", "name", "kind", "is_active")
