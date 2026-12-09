from decimal import Decimal

from django.db.models import Q, Sum

from ..models import FinancialCategory, FinancialMovement, Payment


ZERO = Decimal("0.00")


def movement_rows(business, start=None, end=None):
    rows = business.movements.all()
    if start is not None:
        rows = rows.filter(date__gte=start)
    if end is not None:
        rows = rows.filter(date__lte=end)
    return rows


def movement_totals(business, start=None, end=None):
    return movement_rows(business, start, end).filter(
        status=FinancialMovement.Status.POSTED,
    ).aggregate(
        income=Sum("amount", filter=Q(category__kind=FinancialCategory.Kind.INCOME), default=ZERO),
        expenses=Sum("amount", filter=Q(category__kind=FinancialCategory.Kind.EXPENSE), default=ZERO),
    )


def net_profit(business, start, end):
    totals = movement_totals(business, start, end)
    return (totals["income"] - totals["expenses"]).quantize(ZERO)


def financial_summary(business, start=None, end=None):
    totals = movement_totals(business, start, end)
    distributions = business.distributions.all()
    if start is not None:
        distributions = distributions.filter(period_end__gte=start)
    if end is not None:
        distributions = distributions.filter(period_end__lte=end)

    distributed = distributions.aggregate(total=Sum("total", default=ZERO))["total"]
    paid = Payment.objects.filter(allocation__distribution__in=distributions).aggregate(
        total=Sum("amount", default=ZERO),
    )["total"]
    totals.update(
        net=totals["income"] - totals["expenses"],
        distributed=distributed,
        paid=paid,
        pending=distributed - paid,
    )
    return {key: str(value.quantize(ZERO)) for key, value in totals.items()}
