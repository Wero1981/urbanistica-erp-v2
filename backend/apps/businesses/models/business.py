"""Información general del negocio."""

from django.db import models


class Business(models.Model):
    class Activity(models.TextChoices):
        HOTEL = "hotel", "Hotel"
        PARKING = "parking", "Estacionamiento"
        SCHOOL = "school", "Escuela"
        PHARMACY = "pharmacy", "Farmacia"

    company = models.ForeignKey(
        "companies.Company",
        on_delete=models.PROTECT,
    )

    name = models.CharField(max_length=200)

    activity = models.CharField(
        max_length=20,
        choices=Activity.choices,
    )

    business_type = models.ForeignKey(
        "businesses.BusinessType",
        on_delete=models.PROTECT,
        related_name="businesses",
        null=True,
        blank=True,
    )

    properties = models.ManyToManyField(
        "properties.Property",
        blank=True,
        related_name="businesses",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name", "id"]
