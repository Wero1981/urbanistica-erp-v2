from django.db import models


class FinancialPeriodClose(models.Model):
    """Registro de los periodos financieros cerrados."""

    business = models.ForeignKey(
        "businesses.Business",
        on_delete=models.PROTECT,
        related_name="period_closes",
    )

    period_start = models.DateField()

    period_end = models.DateField()

    closed_at = models.DateTimeField(auto_now_add=True)

    closed_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.PROTECT,
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=[
                    "business",
                    "period_start",
                    "period_end",
                ],
                name="business_unique_period_close",
            )
        ]
