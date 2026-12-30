from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.companies.models import Company

from ..models import FinancialCategory, FinancialMovement
from .financial_period import ensure_open_period, lock_business, overlapping_periods
from .financial_summary import net_profit


def seed_categories(company):
    Company.objects.select_for_update().get(pk=company.pk)
    if not company.financial_categories.exists():
        company.financial_categories.bulk_create([
            FinancialCategory(company=company, name="Ingresos operativos", kind=FinancialCategory.Kind.INCOME),
            FinancialCategory(company=company, name="Gastos operativos", kind=FinancialCategory.Kind.EXPENSE),
        ])


@transaction.atomic
def save_category(company, data, category_id=None):
    Company.objects.select_for_update().get(pk=company.pk)
    rows = company.financial_categories.all()
    category = get_object_or_404(rows, pk=category_id) if category_id else None
    if category and "kind" in data and category.kind != data["kind"]:
        raise ValidationError({"kind": "El tipo de una categoría se conserva en el historial."})
    name = data.get("name", category.name if category else None)
    kind = data.get("kind", category.kind if category else None)
    if rows.filter(name__iexact=name, kind=kind).exclude(pk=category_id).exists():
        raise ValidationError({"name": "Ya existe una categoría con ese nombre y tipo."})
    if category is None:
        return company.financial_categories.create(**data)
    for field, value in data.items():
        setattr(category, field, value)
    category.save()
    return category


def ensure_distributions_covered(business, date, decrease):
    for distribution in overlapping_periods(business.distributions.all(), date, date):
        if net_profit(business, distribution.period_start, distribution.period_end) - decrease < distribution.total:
            raise ValidationError({"amount": "El movimiento dejaría un reparto confirmado sin utilidad suficiente."})


@transaction.atomic
def register_movement(business, data):
    business = lock_business(business)
    category = FinancialCategory.objects.select_for_update().filter(
        pk=data["category"].pk, company_id=business.company_id, is_active=True,
    ).first()
    if category is None:
        raise ValidationError({"category": "Seleccione una categoría activa de la empresa."})
    property_item = data.get("property")
    if property_item and not business.properties.filter(
        pk=property_item.pk, asset__company_id=business.company_id,
    ).exists():
        raise ValidationError({"property": "El inmueble debe pertenecer al negocio y a la empresa activa."})
    ensure_open_period(business, data["date"])
    if category.kind == FinancialCategory.Kind.EXPENSE:
        ensure_distributions_covered(business, data["date"], data["amount"])
    return business.movements.create(**{**data, "category": category})


@transaction.atomic
def cancel_movement(business, movement_id):
    business = lock_business(business)
    movement = get_object_or_404(business.movements.select_related("category"), pk=movement_id)
    if movement.status == FinancialMovement.Status.CANCELLED:
        return movement
    ensure_open_period(business, movement.date)
    if movement.category.kind == FinancialCategory.Kind.INCOME:
        ensure_distributions_covered(business, movement.date, movement.amount)
    movement.status = FinancialMovement.Status.CANCELLED
    movement.cancelled_at = timezone.now()
    movement.save(update_fields=("status", "cancelled_at"))
    return movement
