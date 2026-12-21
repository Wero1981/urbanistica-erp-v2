"""Indicadores operativos de los negocios de la empresa."""

from datetime import date
from decimal import Decimal

from django.db.models import Q, Sum
from django.db.models.functions import TruncMonth

from apps.businesses.models.movement import FinancialMovement
from apps.businesses.models.financial_category import FinancialCategory


ZERO = Decimal("0.00")


def get_financial_movements(company, start_date, end_date):
    """Obtiene los movimientos vigentes de la empresa."""

    return FinancialMovement.objects.filter(
        business__company=company,
        category__company=company,
        status=FinancialMovement.Status.POSTED,
        date__range=(start_date, end_date),
    )


def get_operating_totals():
    """Define las operaciones de ingresos y gastos."""

    return {
        "income": Sum(
            "amount",
            filter=Q(category__kind=FinancialCategory.Kind.INCOME),
            default=ZERO,
        ),
        "expenses": Sum(
            "amount",
            filter=Q(category__kind=FinancialCategory.Kind.EXPENSE),
            default=ZERO,
        ),
    }


def calculate_margin(income, profit):
    """Calcula el porcentaje del resultado operativo."""

    if income <= ZERO:
        return None

    return (profit / income * Decimal("100")).quantize(Decimal("0.01"))


def get_financial_summary(company, start_date, end_date):
    """Calcula los indicadores generales del periodo."""

    movements = get_financial_movements(
        company,
        start_date,
        end_date,
    )

    totals = movements.aggregate(**get_operating_totals())

    income = totals["income"]
    expenses = totals["expenses"]
    profit = income - expenses

    return {
        "income": income,
        "expenses": expenses,
        "profit": profit,
        "profit_margin": calculate_margin(income, profit),
        "movement_count": movements.count(),
    }


def get_monthly_summary(company, start_date, end_date):
    """Agrupa los movimientos por mes, incluyendo meses vacíos."""

    movements = get_financial_movements(
        company,
        start_date,
        end_date,
    )

    monthly_totals = (
        movements.annotate(month=TruncMonth("date"))
        .values("month")
        .annotate(**get_operating_totals())
        .order_by("month")
    )

    totals_by_month = {item["month"].strftime("%Y-%m"): item for item in monthly_totals}

    results = []

    current = start_date.replace(day=1)
    last_month = end_date.replace(day=1)

    while current <= last_month:
        month = current.strftime("%Y-%m")

        totals = totals_by_month.get(month, {})

        income = totals.get("income", ZERO)
        expenses = totals.get("expenses", ZERO)

        results.append(
            {
                "month": month,
                "income": income,
                "expenses": expenses,
                "profit": income - expenses,
            }
        )

        if current == last_month:
            break

        if current.month == 12:
            current = date(current.year + 1, 1, 1)
        else:
            current = date(
                current.year,
                current.month + 1,
                1,
            )

    return results


def get_business_summary(company, start_date, end_date):
    """Calcula los resultados operativos por negocio."""

    movements = get_financial_movements(
        company,
        start_date,
        end_date,
    )

    totals = (
        movements.values("business_id", "business__name")
        .annotate(**get_operating_totals())
        .order_by("business__name")
    )

    results = []

    for item in totals:
        income = item["income"]
        expenses = item["expenses"]
        profit = income - expenses

        results.append(
            {
                "id": item["business_id"],
                "name": item["business__name"],
                "income": income,
                "expenses": expenses,
                "profit": profit,
                "profit_margin": calculate_margin(income, profit),
            }
        )

    return sorted(
        results,
        key=lambda item: item["profit"],
        reverse=True,
    )


def get_expenses_by_category(company, start_date, end_date):
    """Agrupa los gastos registrados por categoría."""

    movements = get_financial_movements(
        company,
        start_date,
        end_date,
    )

    totals = (
        movements.filter(category__kind=FinancialCategory.Kind.EXPENSE)
        .values("category_id", "category__name")
        .annotate(total=Sum("amount", default=ZERO))
        .order_by("-total", "category__name")
    )

    return [
        {
            "id": item["category_id"],
            "name": item["category__name"],
            "total": item["total"],
        }
        for item in totals
    ]


def get_recent_movements(
    company,
    start_date,
    end_date,
    limit=10,
):
    """Obtiene los últimos movimientos registrados."""

    movements = (
        get_financial_movements(
            company,
            start_date,
            end_date,
        )
        .select_related("business", "category")
        .order_by("-date", "-id")[:limit]
    )

    return [
        {
            "id": movement.pk,
            "date": movement.date,
            "business_id": movement.business_id,
            "business": movement.business.name,
            "category": movement.category.name,
            "kind": movement.category.kind,
            "description": movement.description,
            "amount": movement.amount,
        }
        for movement in movements
    ]
