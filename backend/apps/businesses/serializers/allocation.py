"""Serialización de utilidades asignadas a cada socio."""

from decimal import Decimal

from rest_framework import serializers

from ..models import Allocation
from .payment import PaymentSerializer


class AllocationSerializer(serializers.ModelSerializer):

    payments = PaymentSerializer(
        many=True,
        read_only=True,
    )

    paid = serializers.SerializerMethodField()

    balance = serializers.SerializerMethodField()

    def get_paid(self, obj):
        return str(
            sum(
                (payment.amount for payment in obj.payments.all()),
                Decimal("0.00"),
            )
        )

    def get_balance(self, obj):
        return str(obj.amount - Decimal(self.get_paid(obj)))

    class Meta:
        model = Allocation

        fields = (
            "id",
            "partner",
            "partner_name",
            "percentage",
            "amount",
            "paid",
            "balance",
            "payments",
        )
