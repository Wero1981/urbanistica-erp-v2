"""Información general del negocio."""

from django.db import models


class Business(models.Model):
    company = models.ForeignKey(
        "companies.Company",
        on_delete=models.PROTECT,
    )

    name = models.CharField(max_length=200)

    business_type = models.ForeignKey(
        "businesses.BusinessType",
        on_delete=models.PROTECT,
        related_name="businesses",
    )

    properties = models.ManyToManyField(
        "properties.Property",
        blank=True,
        related_name="businesses",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name", "id"]
