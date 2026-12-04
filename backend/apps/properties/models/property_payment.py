"""Pagos de adquisición vinculados exclusivamente a un inmueble."""
from decimal import Decimal
from uuid import uuid4

from django.core.validators import MinValueValidator
from django.db import models


class PropertyPayment(models.Model):
    class Method(models.TextChoices):
        CASH = "cash", "Efectivo"
        TRANSFER = "transfer", "Transferencia"
        CHECK = "check", "Cheque"
        CARD = "card", "Tarjeta"

    id = models.UUIDField(primary_key=True, default=uuid4, editable=False)
    property = models.ForeignKey("properties.Property", on_delete=models.CASCADE, related_name="payments")
    method = models.CharField(max_length=20, choices=Method.choices)
    bank = models.CharField(max_length=200, blank=True)
    date = models.DateField()
    amount = models.DecimalField(max_digits=16, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "properties_payments"
        ordering = ["created_at", "id"]
        constraints = [
            models.CheckConstraint(condition=models.Q(amount__gt=0), name="property_payment_positive_amount"),
            models.CheckConstraint(
                condition=(models.Q(method="cash", bank="") | (models.Q(method__in=["transfer", "check", "card"]) & ~models.Q(bank=""))),
                name="property_payment_method_bank",
            ),
        ]
