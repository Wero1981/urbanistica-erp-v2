"""Documentos privados del inmueble y comprobantes de sus pagos."""
from pathlib import Path
from uuid import uuid4

from django.db import models
from ..services.documents import PropertyDocumentStorage


def property_document_path(instance, filename):
    return f"{instance.property.asset.company_id}/{instance.property_id}/{uuid4().hex}{Path(filename).suffix.lower()}"


class PropertyDocument(models.Model):
    property = models.ForeignKey("properties.Property", on_delete=models.CASCADE, related_name="documents")
    payment = models.OneToOneField("properties.PropertyPayment", on_delete=models.CASCADE, null=True, blank=True, related_name="document")
    slot = models.CharField(max_length=50)
    file = models.FileField(upload_to=property_document_path, storage=PropertyDocumentStorage(), max_length=255)
    name = models.CharField(max_length=255)
    size = models.PositiveIntegerField()
    uploaded_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "properties_documents"
        ordering = ["id"]
        constraints = [models.UniqueConstraint(fields=["property", "slot"], name="unique_property_document_slot")]
