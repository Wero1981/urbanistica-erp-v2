"""Reglas monetarias y vigencias; las escrituras se serializan por negocio."""
import hashlib
import json
from datetime import date
from decimal import Decimal, ROUND_DOWN
from django.db.models import Q
from rest_framework.exceptions import ValidationError
from .models import Allocation


def validate_participation(business, data, instance=None):
    start = data.get("start_date", getattr(instance, "start_date", None))
    end = data.get("end_date", getattr(instance, "end_date", None))
    partner = data.get("partner", getattr(instance, "partner", None))
    if end and end < start:
        raise ValidationError({"end_date": "El término no puede ser anterior al inicio."})
    overlapping = business.participations.filter(partner=partner, start_date__lte=end or date.max).filter(Q(end_date__isnull=True) | Q(end_date__gte=start))
    if instance:
        overlapping = overlapping.exclude(pk=instance.pk)
        for closing in business.distributions.filter(period_end__gte=start).values_list("period_end", flat=True):
            previously_valid = instance.end_date is None or closing <= instance.end_date
            now_valid = end is None or closing <= end
            if previously_valid != now_valid:
                raise ValidationError("La vigencia no puede cambiar la participación en un cierre ya repartido.")
    elif business.distributions.filter(period_end__gte=start, period_end__lte=end or date.max).exists():
        raise ValidationError("No puede agregar una participación que cambie un cierre ya repartido.")
    if overlapping.exists():
        raise ValidationError("El socio ya tiene una participación con vigencia superpuesta en este negocio.")


def preview_distribution(business, data):
    start, end, total = data["period_start"], data["period_end"], data["total"]
    if end < start:
        raise ValidationError({"period_end": "El cierre no puede ser anterior al inicio."})
    if business.distributions.filter(period_start__lte=end, period_end__gte=start).exists():
        raise ValidationError("Ya existe un reparto confirmado para un periodo superpuesto.")
    memberships = list(business.participations.select_related("partner__person").filter(start_date__lte=end).filter(Q(end_date__isnull=True) | Q(end_date__gte=end)).order_by("partner_id", "id"))
    percentage_total = sum((p.percentage for p in memberships), Decimal("0"))
    rows = []
    remainders = []
    for p in memberships:
        raw = total * p.percentage / 100
        amount = raw.quantize(Decimal(".01"), rounding=ROUND_DOWN)
        remainders.append(raw - amount)
        rows.append({"participation": p.pk, "partner": p.partner_id, "partner_name": str(p.partner.person), "percentage": str(p.percentage), "amount": amount})
    valid = percentage_total == 100
    if valid:
        cents = int((total - sum((r["amount"] for r in rows), Decimal("0"))) * 100)
        for index in sorted(range(len(rows)), key=lambda i: (-remainders[i], rows[i]["partner"]))[:cents]:
            rows[index]["amount"] += Decimal(".01")
    for row in rows:
        row["amount"] = str(row["amount"])
    token = hashlib.sha256(json.dumps([business.pk, str(start), str(end), str(total), rows], sort_keys=True).encode()).hexdigest()
    return {"rows": rows, "percentage_total": str(percentage_total), "valid": valid, "preview_token": token}


def create_allocations(distribution, rows):
    Allocation.objects.bulk_create([Allocation(distribution=distribution, participation_id=row["participation"], partner_id=row["partner"], partner_name=row["partner_name"], percentage=row["percentage"], amount=row["amount"]) for row in rows])
