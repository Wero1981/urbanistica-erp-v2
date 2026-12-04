"""Serialización de distribuciones de utilidades."""

from decimal import Decimal

from rest_framework import serializers

from ..models import Distribution
from .allocation import AllocationSerializer


class DistributionInputSerializer(serializers.Serializer):

    period_start = serializers.DateField()

    period_end = serializers.DateField()

    total = serializers.DecimalField(
        max_digits=16,
        decimal_places=2,
        min_value=Decimal(".01"),
    )

    request_id = serializers.UUIDField(required=False)

    preview_token = serializers.CharField(required=False)


class DistributionSerializer(serializers.ModelSerializer):

    allocations = AllocationSerializer(
        many=True,
        read_only=True,
    )

    class Meta:
        model = Distribution

        fields = (
            "id",
            "period_start",
            "period_end",
            "total",
            "allocations",
            "created_at",
        )
