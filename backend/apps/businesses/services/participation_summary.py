"""Consulta de porcentajes de participación de un negocio."""

from decimal import Decimal

from django.db.models import Q, Sum, Count
from django.utils import timezone


MAX_PERCENTAGE = Decimal("100.00")
ZERO_PERCENTAGE = Decimal("0.00")


def get_participation_summary(business, reference_date=None):
    """Obtener el resumen de participaciones en una fecha."""

    reference_date = reference_date or timezone.localdate()

    # Consultar las participaciones vigentes.
    participations = business.participations.filter(
        start_date__lte=reference_date,
    ).filter(Q(end_date__isnull=True) | Q(end_date__gte=reference_date))

    # Calcular porcentajes y cantidad de socios.
    summary = participations.aggregate(
        assigned=Sum("percentage"),
        partners=Count("partner", distinct=True),
    )

    assigned = summary["assigned"] or ZERO_PERCENTAGE

    available = max(
        ZERO_PERCENTAGE,
        MAX_PERCENTAGE - assigned,
    )

    return {
        "date": reference_date.isoformat(),
        "partners_count": summary["partners"],
        "assigned_percentage": assigned,
        "available_percentage": available,
        "is_complete": assigned == MAX_PERCENTAGE,
        "is_valid": assigned <= MAX_PERCENTAGE,
    }
