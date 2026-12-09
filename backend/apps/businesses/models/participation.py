"""Participaciones históricas de los socios."""

from django.db import models

from apps.companies.services.documents import CompanyDocumentStorage

from .documents import business_document_path
from .business import Business


class Participation(models.Model):

    business = models.ForeignKey(
        Business,
        on_delete=models.PROTECT,
        related_name="participations",
    )

    partner = models.ForeignKey(
        "companies.CompanyPartner",
        on_delete=models.PROTECT,
        related_name="business_participations",
    )

    percentage = models.DecimalField(
        max_digits=5,
        decimal_places=2,
    )

    start_date = models.DateField()

    end_date = models.DateField(
        null=True,
        blank=True,
    )

    agreement = models.FileField(
        upload_to=business_document_path,
        storage=CompanyDocumentStorage(),
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-start_date", "id"]

        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    percentage__gt=0,
                    percentage__lte=100,
                ),
                name="business_valid_percentage",
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(end_date__isnull=True)
                    | models.Q(end_date__gte=models.F("start_date"))
                ),
                name="business_valid_validity",
            ),
        ]
