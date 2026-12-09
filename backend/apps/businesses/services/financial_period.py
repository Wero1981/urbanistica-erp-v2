from django.db import transaction
from rest_framework.exceptions import ValidationError

from ..models import Business


def lock_business(business):
    return Business.objects.select_for_update().get(pk=business.pk)


def overlapping_periods(rows, start, end):
    if start is not None:
        rows = rows.filter(period_end__gte=start)
    if end is not None:
        rows = rows.filter(period_start__lte=end)
    return rows


def ensure_open_period(business, date):
    if overlapping_periods(business.period_closes.all(), date, date).exists():
        raise ValidationError({"date": "El periodo ya está cerrado."})


@transaction.atomic
def close_period(business, user, data):
    business = lock_business(business)
    start, end = data["period_start"], data["period_end"]
    if end < start:
        raise ValidationError({"period_end": "El cierre no puede ser anterior al inicio."})
    if overlapping_periods(business.period_closes.all(), start, end).exists():
        raise ValidationError({"period_end": "Ya existe un cierre para un periodo traslapado."})
    return business.period_closes.create(closed_by=user, **data)
