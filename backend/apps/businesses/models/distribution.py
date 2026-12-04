"""Distribuciones de utilidades por periodo."""

from django.db import models

from .business import Business


class Distribution(models.Model):

    business = models.ForeignKey(
        Business,
        on_delete=models.PROTECT,
        related_name="distributions",
    )

    period_start = models.DateField()

    period_end = models.DateField()

    total = models.DecimalField(
        max_digits=16,
        decimal_places=2,
    )

    request_id = models.UUIDField()

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-period_end", "-id"]

        constraints = [
            models.UniqueConstraint(
                fields=["business", "request_id"],
                name="business_distribution_request",
            ),
            models.CheckConstraint(
                condition=models.Q(total__gt=0),
                name="business_distribution_positive",
            ),
            models.CheckConstraint(
                condition=models.Q(
                    period_end__gte=models.F("period_start")
                ),
                name="business_distribution_period",
            ),
        ]
