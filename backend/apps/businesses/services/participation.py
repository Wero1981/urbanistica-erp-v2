"""Reglas de validación de participaciones y vigencias."""

from datetime import date

from django.db.models import Q
from rest_framework.exceptions import ValidationError


def validate_participation(business, data, instance=None):
    """Valida la vigencia y protege las participaciones históricas."""

    start = data.get(
        "start_date",
        getattr(instance, "start_date", None),
    )

    end = data.get(
        "end_date",
        getattr(instance, "end_date", None),
    )

    partner = data.get(
        "partner",
        getattr(instance, "partner", None),
    )

    # Validar el periodo de participación.
    if end and end < start:
        raise ValidationError({
            "end_date": "El término no puede ser anterior al inicio."
        })

    # Buscar participaciones superpuestas del mismo socio.
    overlapping = business.participations.filter(
        partner=partner,
        start_date__lte=end or date.max,
    ).filter(
        Q(end_date__isnull=True)
        | Q(end_date__gte=start)
    )

    if instance:
        overlapping = overlapping.exclude(pk=instance.pk)

        # Proteger las distribuciones históricas.
        closings = business.distributions.filter(
            period_end__gte=start,
        ).values_list("period_end", flat=True)

        for closing in closings:
            previously_valid = (
                instance.end_date is None
                or closing <= instance.end_date
            )

            now_valid = (
                end is None
                or closing <= end
            )

            if previously_valid != now_valid:
                raise ValidationError(
                    "La vigencia no puede cambiar la participación "
                    "en un cierre ya repartido."
                )

    elif business.distributions.filter(
        period_end__gte=start,
        period_end__lte=end or date.max,
    ).exists():
        raise ValidationError(
            "No puede agregar una participación "
            "que cambie un cierre ya repartido."
        )

    if overlapping.exists():
        raise ValidationError(
            "El socio ya tiene una participación "
            "con vigencia superpuesta en este negocio."
        )
