from decimal import Decimal

from django.core.validators import MinValueValidator, MaxValueValidator
from django.db import models


class Vehicle(models.Model):
    """Información específica de un vehículo patrimonial."""

    asset = models.OneToOneField("properties.Asset", on_delete=models.PROTECT, related_name="vehicle_detail")
    vehicle_type = models.CharField(max_length=80, blank=True)
    brand = models.CharField(max_length=100)
    model = models.CharField(max_length=150)
    year = models.PositiveSmallIntegerField(null=True, blank=True, validators=[MinValueValidator(1886), MaxValueValidator(2200)])
    vin = models.CharField(max_length=17, blank=True, db_index=True)
    plates = models.CharField(max_length=20, blank=True)
    color = models.CharField(max_length=50, blank=True)
    acquisition_date = models.DateField(null=True, blank=True)
    seller = models.CharField(max_length=200, blank=True)
    initial_value = models.DecimalField(max_digits=16, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(Decimal("0"))])
    registration_state = models.CharField(max_length=100, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "properties_vehicles"
        constraints = [models.UniqueConstraint(fields=["asset", "vin"], name="vehicle_unique_vin_per_asset")]

    def __str__(self):
        return f"{self.brand} {self.model}"
