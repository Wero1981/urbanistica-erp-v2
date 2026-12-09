"""Reglas monetarias para la distribución de utilidades."""

import hashlib
import json

from decimal import Decimal, ROUND_DOWN

from django.db import transaction
from django.db.models import Q, Sum
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import ValidationError

from ..models import Allocation
from .financial_period import lock_business, overlapping_periods
from .financial_summary import net_profit, ZERO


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
    if overlapping_periods(business.distributions.all(), start, end).exists():
        raise ValidationError(
            "Ya existe un reparto confirmado "
            "para un periodo superpuesto."
        )

    available = net_profit(business, start, end)
    if total > available:
        raise ValidationError({"total": "El importe excede la utilidad neta disponible."})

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
        "available": str(available),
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


@transaction.atomic
def confirm_distribution(business, data):
    if not data.get("request_id") or not data.get("preview_token"):
        raise ValidationError("Obtenga la vista previa antes de confirmar el reparto.")
    business = lock_business(business)
    values = {key: data[key] for key in ("period_start", "period_end", "total", "request_id")}
    existing = business.distributions.filter(request_id=values["request_id"]).first()
    if existing:
        if any(getattr(existing, key) != value for key, value in values.items()):
            raise ValidationError("La referencia de solicitud ya corresponde a otro reparto.")
        return existing, False

    preview = preview_distribution(business, data)
    if not preview["valid"]:
        raise ValidationError("Los porcentajes vigentes al cierre deben sumar 100 %.")
    if data["preview_token"] != preview["preview_token"]:
        raise ValidationError("La participación cambió. Actualice la vista previa antes de confirmar.")
    record = business.distributions.create(**values)
    create_allocations(record, preview["rows"])
    return record, True


@transaction.atomic
def register_payment(business, allocation_id, data):
    business = lock_business(business)
    allocation = get_object_or_404(
        Allocation.objects.select_related("distribution"),
        pk=allocation_id,
        distribution__business=business,
    )
    existing = allocation.payments.filter(request_id=data["request_id"]).first()
    if existing:
        if any(getattr(existing, key) != data.get(key, "") for key in ("date", "amount", "reference")):
            raise ValidationError("La referencia de solicitud ya corresponde a otro pago.")
        return existing, False

    paid = allocation.payments.aggregate(total=Sum("amount", default=ZERO))["total"]
    if data["amount"] > (allocation.amount - paid).quantize(ZERO):
        raise ValidationError({"amount": "El importe excede el saldo pendiente del socio en este reparto."})
    if data["date"] < allocation.distribution.period_end:
        raise ValidationError({"date": "El pago no puede ser anterior al cierre del periodo."})
    return allocation.payments.create(**data), True
