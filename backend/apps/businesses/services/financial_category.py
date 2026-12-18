"""Inicialización de categorías financieras por empresa."""

from django.db import transaction

from apps.businesses.models import FinancialCategory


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

    created_count = 0

    categories = (
        (FinancialCategory.Kind.INCOME, INCOME_CATEGORIES),
        (FinancialCategory.Kind.EXPENSE, EXPENSE_CATEGORIES),
    )

    for kind, names in categories:
        for name in names:
            category, created = FinancialCategory.objects.get_or_create(
                company=company,
                name=name,
                kind=kind,
                defaults={
                    "is_active": True,
                },
            )

            if created:
                created_count += 1

    return created_count
