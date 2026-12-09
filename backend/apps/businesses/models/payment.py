"""Pagos parciales o totales de utilidades."""

from django.db import models

from apps.companies.services.documents import CompanyDocumentStorage

from .documents import business_document_path
from .allocation import Allocation


class Payment(models.Model):

    allocation = models.ForeignKey(
        Allocation,
        on_delete=models.PROTECT,
        related_name="payments",
    )

    date = models.DateField()

    amount = models.DecimalField(
        max_digits=16,
        decimal_places=2,
    )

    reference = models.CharField(
        max_length=200,
        blank=True,
    )

    receipt = models.FileField(
        upload_to=business_document_path,
        storage=CompanyDocumentStorage(),
        blank=True,
    )

    request_id = models.UUIDField()

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["date", "id"]

        constraints = [
            models.UniqueConstraint(
                fields=["allocation", "request_id"],
                name="business_payment_request",
            ),
            models.CheckConstraint(
                condition=models.Q(amount__gt=0),
                name="business_payment_positive",
            ),
        ]
