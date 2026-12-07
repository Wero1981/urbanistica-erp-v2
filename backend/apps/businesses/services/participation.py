"""Reglas de validación de participaciones y vigencias."""

from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Q
from rest_framework.exceptions import ValidationError


MAX_PARTICIPATION_PERCENTAGE = Decimal("100.00")
ZERO_PERCENTAGE = Decimal("0.00")


def validate_participation_percentage(
    business,
    start,
    end,
    percentage,
    instance=None,
):
    """Validar que ninguna fecha supere el 100 % de participación."""

    participations = business.participations.filter(
        start_date__lte=end or date.max,
    ).filter(Q(end_date__isnull=True) | Q(end_date__gte=start))

    # Excluir la participación que se está modificando.
    if instance is not None:
        participations = participations.exclude(
            pk=instance.pk,
        )

    # Registrar los cambios de porcentaje por fecha.
    events = {
        start: percentage,
    }

    for participation in participations:
        # Limitar la vigencia al periodo que se está validando.
        effective_start = max(
            start,
            participation.start_date,
        )

        effective_end = min(
            end or date.max,
            participation.end_date or date.max,
        )

        # Agregar el porcentaje al comenzar la vigencia.
        events[effective_start] = (
            events.get(effective_start, ZERO_PERCENTAGE) + participation.percentage
        )

        # Retirar el porcentaje al día siguiente del término.
        if effective_end < date.max:
            next_day = effective_end + timedelta(days=1)

            if end is None or next_day <= end:
                events[next_day] = (
                    events.get(next_day, ZERO_PERCENTAGE) - participation.percentage
                )

    accumulated = ZERO_PERCENTAGE

    # Revisar cronológicamente cada cambio de participación.
    for event_date in sorted(events):
        accumulated += events[event_date]

        if accumulated > MAX_PARTICIPATION_PERCENTAGE:
            available = max(
                ZERO_PERCENTAGE,
                MAX_PARTICIPATION_PERCENTAGE - (accumulated - percentage),
            )

            raise ValidationError(
                {
                    "percentage": (
                        f"La participación supera el 100 % "
                        f"el {event_date:%d/%m/%Y}. "
                        f"Porcentaje acumulado: {accumulated:.2f} %. "
                        f"Disponible en esa fecha: {available:.2f} %."
                    )
                }
            )


def validate_participation(business, data, instance=None):
    """Validar vigencias, porcentajes e historial."""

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

    percentage = data.get(
        "percentage",
        getattr(instance, "percentage", None),
    )

    # Validar porcentaje individual.
    if (
        percentage is None
        or percentage <= ZERO_PERCENTAGE
        or percentage > MAX_PARTICIPATION_PERCENTAGE
    ):
        raise ValidationError(
            {
                "percentage": (
                    "El porcentaje debe ser mayor que 0 y menor o igual a 100."
                )
            }
        )

    # Validar el periodo de participación.
    if end and end < start:
        raise ValidationError(
            {"end_date": ("El término no puede ser anterior al inicio.")}
        )

    # Buscar participaciones superpuestas del mismo socio.
    overlapping = business.participations.filter(
        partner=partner,
        start_date__lte=end or date.max,
    ).filter(Q(end_date__isnull=True) | Q(end_date__gte=start))

    if instance:
        overlapping = overlapping.exclude(
            pk=instance.pk,
        )

        # Proteger las distribuciones históricas.
        closings = business.distributions.filter(
            period_end__gte=start,
        ).values_list(
            "period_end",
            flat=True,
        )

        for closing in closings:
            previously_valid = instance.end_date is None or closing <= instance.end_date

            now_valid = end is None or closing <= end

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
            "No puede agregar una participación que cambie un cierre ya repartido."
        )

    # Impedir participaciones simultáneas del mismo socio.
    if overlapping.exists():
        raise ValidationError(
            "El socio ya tiene una participación "
            "con vigencia superpuesta en este negocio."
        )

    # Validar el porcentaje acumulado durante toda la vigencia.
    validate_participation_percentage(
        business=business,
        start=start,
        end=end,
        percentage=percentage,
        instance=instance,
    )
