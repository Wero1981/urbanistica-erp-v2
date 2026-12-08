from decimal import Decimal
from uuid import uuid4
from django.core.validators import MinValueValidator
from django.db import models


class VehiclePayment(models.Model):
    class Method(models.TextChoices):
        CASH = "cash", "Efectivo"
        TRANSFER = "transfer", "Transferencia"
        CHECK = "check", "Cheque"
        CARD = "card", "Tarjeta"
    id = models.UUIDField(primary_key=True, default=uuid4, editable=False)
    vehicle = models.ForeignKey("properties.Vehicle", on_delete=models.CASCADE, related_name="payments")
    method = models.CharField(max_length=20, choices=Method.choices)
    bank = models.CharField(max_length=200, blank=True)
    date = models.DateField()
    amount = models.DecimalField(max_digits=16, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    reference = models.CharField(max_length=200, blank=True)
    class Meta:
        db_table = "properties_vehicle_payments"
        ordering = ["date", "id"]
