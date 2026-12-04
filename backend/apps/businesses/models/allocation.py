"""Asignaciones históricas de utilidades por socio."""

from django.db import models

from .distribution import Distribution
from .participation import Participation


class Allocation(models.Model):

    distribution = models.ForeignKey(
        Distribution,
        on_delete=models.PROTECT,
        related_name="allocations",
    )

    participation = models.ForeignKey(
        Participation,
        on_delete=models.PROTECT,
    )

    partner = models.ForeignKey(
        "companies.CompanyPartner",
        on_delete=models.PROTECT,
    )

    partner_name = models.CharField(max_length=260)

    percentage = models.DecimalField(
        max_digits=5,
        decimal_places=2,
    )

    amount = models.DecimalField(
        max_digits=16,
        decimal_places=2,
    )

    class Meta:
        ordering = ["id"]

        constraints = [
            models.UniqueConstraint(
                fields=["distribution", "partner"],
                name="business_unique_allocation",
            ),
        ]
