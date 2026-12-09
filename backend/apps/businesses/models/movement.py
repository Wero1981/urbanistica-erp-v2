from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models

from apps.companies.services.documents import CompanyDocumentStorage

from .documents import business_document_path


class FinancialMovement(models.Model):
    """Registro de ingresos y gastos de un negocio."""

    class PaymentMethod(models.TextChoices):
        CASH = "cash", "Efectivo"
        TRANSFER = "transfer", "Transferencia"
        CARD = "card", "Tarjeta"
        CHECK = "check", "Cheque"
        OTHER = "other", "Otro"

    class Status(models.TextChoices):
        POSTED = "posted", "Registrado"
        CANCELLED = "cancelled", "Cancelado"

    business = models.ForeignKey(
        "businesses.Business",
        on_delete=models.PROTECT,
        related_name="movements",
    )

    category = models.ForeignKey(
        "businesses.FinancialCategory",
        on_delete=models.PROTECT,
        related_name="movements",
    )

    property = models.ForeignKey(
        "properties.Property",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="financial_movements",
    )

    date = models.DateField()

    amount = models.DecimalField(
        max_digits=16,
        decimal_places=2,
        validators=[
            MinValueValidator(Decimal("0.01")),
        ],
    )

    description = models.TextField(blank=True)

    reference = models.CharField(
        max_length=200,
        blank=True,
    )

    payment_method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices,
    )

    status = models.CharField(
        max_length=15,
        choices=Status.choices,
        default=Status.POSTED,
    )

    recurring = models.BooleanField(default=False)

    receipt = models.FileField(
        upload_to=business_document_path,
        storage=CompanyDocumentStorage(),
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    cancelled_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ["-date", "-id"]

        constraints = [
            models.CheckConstraint(
                condition=models.Q(amount__gt=0),
                name="business_movement_positive",
            )
        ]
