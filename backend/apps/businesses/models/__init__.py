"""Modelos del módulo de Negocios."""

from uuid import uuid4


def business_document_path(instance, filename):
    """Genera la ruta privada de los documentos del negocio."""
    business = (
        instance.business
        if isinstance(instance, Participation)
        else instance.allocation.distribution.business
    )

    return (
        f"companies/{business.company_id}/businesses/"
        f"{business.pk}/{uuid4().hex}/{filename}"
    )


from .allocation import Allocation
from .business import Business
from .business_type import BusinessType
from .distribution import Distribution
from .participation import Participation
from .payment import Payment
from .movement import FinancialCategory, FinancialMovement, FinancialPeriodClose

__all__ = [
    "Allocation",
    "Business",
    "BusinessType",
    "Distribution",
    "Participation",
    "Payment",
    "business_document_path",
    "FinancialCategory", "FinancialMovement", "FinancialPeriodClose",
]
