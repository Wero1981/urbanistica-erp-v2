
"""Documentos asociados a empresas."""

from uuid import uuid4

from django.conf import settings
from django.db import models
from ..services.documents import CompanyDocumentStorage


def company_document_path(instance, filename):
    """Organiza los archivos por empresa."""

    return f"companies/{instance.company_id}/documents/{uuid4().hex}/{filename}"


class CompanyDocument(models.Model):

    class DocumentType(models.TextChoices):
        ACTA = "acta", "Acta constitutiva"
        RFC = "rfc", "Constancia de situación fiscal"
        PODER = "poder", "Poder notarial"
        IDENTIFICACION = "identificacion", "Identificación"
        COMPROBANTE = "comprobante", "Comprobante de domicilio"
        ASAMBLEA = "asamblea", "Acta de asamblea"
        FIEL = "fiel", "FIEL"
        SELLO = "sello", "Sello fiscal"
        OTRO = "otro", "Otro"

    company = models.ForeignKey(
        "companies.Company",
        on_delete=models.CASCADE,
        related_name="documents",
    )

    representative = models.ForeignKey(
        "companies.CompanyRepresentative", on_delete=models.PROTECT,
        null=True, blank=True, related_name="documents",
    )
    partner = models.ForeignKey(
        "companies.CompanyPartner", on_delete=models.PROTECT,
        null=True, blank=True, related_name="documents",
    )
    valid_from = models.DateTimeField(null=True, blank=True)
    valid_until = models.DateTimeField(null=True, blank=True)

    document_type = models.CharField(
        max_length=30,
        choices=DocumentType.choices,
    )

    title = models.CharField(max_length=200)

    file = models.FileField(
        upload_to=company_document_path,
        storage=CompanyDocumentStorage(),
    )

    description = models.TextField(blank=True)

    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="uploaded_company_documents",
    )

    uploaded_at = models.DateTimeField(auto_now_add=True)

    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "company_documents"
        ordering = ["-uploaded_at"]

    def __str__(self):
        return f"{self.company} - {self.title}"
