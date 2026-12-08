from rest_framework import serializers
from ..models import AssetOperation


class AssetOperationSerializer(serializers.ModelSerializer):
    class Meta:
        model = AssetOperation
        fields = ("id", "kind", "date", "amount", "counterparty", "reference", "description", "created_at")
        read_only_fields = ("id", "created_at")
