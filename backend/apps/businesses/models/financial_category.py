from django.db import models


class FinancialCategory(models.Model):
    """Categorías de ingresos y gastos de una empresa."""

    class Kind(models.TextChoices):
        INCOME = "income", "Ingreso"
        EXPENSE = "expense", "Gasto"

    company = models.ForeignKey(
        "companies.Company",
        on_delete=models.PROTECT,
        related_name="financial_categories",
    )

    name = models.CharField(max_length=120)
    # Identidad de la semilla, independiente del nombre visible.
    seed_name = models.CharField(max_length=120, null=True, editable=False)

    kind = models.CharField(
        max_length=10,
        choices=Kind.choices,
    )

    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["company", "kind", "seed_name"],
                                    name="business_unique_category_seed"),
            models.UniqueConstraint(
                fields=["company", "name", "kind"],
                name="business_unique_financial_category",
            )
        ]
