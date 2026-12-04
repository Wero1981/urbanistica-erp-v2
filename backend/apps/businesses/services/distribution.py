"""Reglas monetarias para la distribución de utilidades."""

import hashlib
import json

from decimal import Decimal, ROUND_DOWN

from django.db.models import Q
from rest_framework.exceptions import ValidationError

from ..models import Allocation


def preview_distribution(business, data):
    """Calcula una vista previa de la distribución de utilidades."""

    start = data["period_start"]
    end = data["period_end"]
    total = data["total"]

    # Validar el periodo de distribución.
    if end < start:
        raise ValidationError({
            "period_end": "El cierre no puede ser anterior al inicio."
        })

    # Evitar distribuciones de periodos superpuestos.
    if business.distributions.filter(
        period_start__lte=end,
        period_end__gte=start,
    ).exists():
        raise ValidationError(
            "Ya existe un reparto confirmado "
            "para un periodo superpuesto."
        )

    # Obtener las participaciones vigentes al cierre.
    memberships = list(
        business.participations
        .select_related("partner__person")
        .filter(start_date__lte=end)
        .filter(
            Q(end_date__isnull=True)
            | Q(end_date__gte=end)
        )
        .order_by("partner_id", "id")
    )

    percentage_total = sum(
        (participation.percentage for participation in memberships),
        Decimal("0"),
    )

    rows = []
    remainders = []

    # Calcular la utilidad correspondiente a cada socio.
    for participation in memberships:
        raw = total * participation.percentage / 100

        amount = raw.quantize(
            Decimal(".01"),
            rounding=ROUND_DOWN,
        )

        remainders.append(raw - amount)

        rows.append({
            "participation": participation.pk,
            "partner": participation.partner_id,
            "partner_name": str(participation.partner.person),
            "percentage": str(participation.percentage),
            "amount": amount,
        })

    valid = percentage_total == 100

    # Distribuir los centavos restantes por mayor residuo.
    if valid:
        cents = int(
            (
                total
                - sum(
                    (row["amount"] for row in rows),
                    Decimal("0"),
                )
            ) * 100
        )

        indexes = sorted(
            range(len(rows)),
            key=lambda index: (
                -remainders[index],
                rows[index]["partner"],
            ),
        )

        for index in indexes[:cents]:
            rows[index]["amount"] += Decimal(".01")

    # Preparar los importes para la respuesta.
    for row in rows:
        row["amount"] = str(row["amount"])

    # Generar el identificador de integridad de la vista previa.
    token = hashlib.sha256(
        json.dumps(
            [
                business.pk,
                str(start),
                str(end),
                str(total),
                rows,
            ],
            sort_keys=True,
        ).encode()
    ).hexdigest()

    return {
        "rows": rows,
        "percentage_total": str(percentage_total),
        "valid": valid,
        "preview_token": token,
    }


def create_allocations(distribution, rows):
    """Registra las asignaciones históricas de utilidades."""

    Allocation.objects.bulk_create([
        Allocation(
            distribution=distribution,
            participation_id=row["participation"],
            partner_id=row["partner"],
            partner_name=row["partner_name"],
            percentage=row["percentage"],
            amount=row["amount"],
        )
        for row in rows
    ])
