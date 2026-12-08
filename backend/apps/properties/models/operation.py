from decimal import Decimal
from django.core.validators import MinValueValidator
from django.db import models


class AssetOperation(models.Model):
    """Historial inmutable de adquisiciones, ventas y recompras."""

    class Kind(models.TextChoices):
        ACQUISITION = "acquisition", "Adquisición"
        SALE = "sale", "Venta"
        REPURCHASE = "repurchase", "Recompra"

    asset = models.ForeignKey("properties.Asset", on_delete=models.PROTECT, related_name="operations")
    kind = models.CharField(max_length=20, choices=Kind.choices)
    date = models.DateField()
    amount = models.DecimalField(max_digits=16, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    counterparty = models.CharField(max_length=200, blank=True)
    reference = models.CharField(max_length=200, blank=True)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "properties_asset_operations"
        ordering = ["-date", "-id"]
        constraints = [models.CheckConstraint(condition=models.Q(amount__gt=0), name="asset_operation_positive_amount")]
