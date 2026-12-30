"""Inicialización de categorías financieras por empresa."""

from django.db import transaction

from apps.businesses.models import FinancialCategory
from apps.companies.models import Company


INCOME_CATEGORIES = (
    "Arrendamiento",
    "Hospedaje",
    "Estacionamiento",
    "Venta de productos",
    "Prestación de servicios",
    "Venta de bienes",
    "Rendimientos financieros",
    "Otros ingresos",
)


EXPENSE_CATEGORIES = (
    "Administración",
    "Mantenimiento",
    "Reparaciones",
    "Agua",
    "Energía eléctrica",
    "Gas",
    "Internet y telefonía",
    "Limpieza",
    "Nómina",
    "Honorarios",
    "Impuestos y derechos",
    "Seguros",
    "Vigilancia",
    "Comisiones bancarias",
    "Publicidad",
    "Materiales y suministros",
    "Otros gastos",
)


@transaction.atomic
def initialize_financial_categories(company):
    """Registra las categorías iniciales sin duplicar registros."""

    Company.objects.select_for_update().get(pk=company.pk)
    created_count = 0

    categories = (
        (FinancialCategory.Kind.INCOME, INCOME_CATEGORIES),
        (FinancialCategory.Kind.EXPENSE, EXPENSE_CATEGORIES),
    )

    for kind, names in categories:
        for name in names:
            rows = company.financial_categories.filter(kind=kind)
            if rows.filter(seed_name=name).exists():
                continue
            category, created = rows.get_or_create(company=company, kind=kind, name=name,
                                                   defaults={"seed_name": name})
            if created:
                created_count += 1
            elif category.seed_name is None:
                rows.filter(pk=category.pk).update(seed_name=name)

    return created_count
