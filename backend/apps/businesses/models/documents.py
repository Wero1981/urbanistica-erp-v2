"""Rutas de los documentos privados de negocios."""

from uuid import uuid4


def business_document_path(instance, filename):
    business = (
        instance.business
        if hasattr(instance, "business_id")
        else instance.allocation.distribution.business
    )
    return f"companies/{business.company_id}/businesses/{business.pk}/{uuid4().hex}/{filename}"
