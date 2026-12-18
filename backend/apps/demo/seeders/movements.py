from datetime import datetime, timedelta, timezone
from decimal import Decimal

from apps.businesses.services.financial_movement import save_category, register_movement, cancel_movement
from .data import MARKER


def seed_categories(ctx, company):
    return [ctx.track(save_category(company, dict(company=company, name=name, kind=kind))) for name, kind in (
        ("DEMO Ingresos por servicios", "income"), ("DEMO Mantenimiento", "expense"),
        ("DEMO Administración", "expense"))]


def seed_movements(ctx, business, categories, periods, business_index):
    properties = list(business.properties.order_by("pk"))
    for month_index, (start, end) in enumerate(periods):
        income = Decimal("65000.00") + Decimal(business_index) * Decimal("7000.00") + Decimal(month_index) * Decimal("2300.00")
        for index, (category, amount) in enumerate(zip(categories, (income, income * Decimal("0.20"), income * Decimal("0.10")))):
            ctx.track(register_movement(business, dict(
                category=category, property=properties[month_index % len(properties)],
                date=start + timedelta(days=4 + index * 5), amount=amount.quantize(Decimal("0.01")),
                description=f"{category.name}: {business.name}. {MARKER}",
                reference=f"DEMO-{start:%Y%m}-{index}", payment_method=("transfer", "card", "cash")[index],
                recurring=index != 1)))
        # Un ejemplo de cancelación que no interviene en la utilidad neta.
        if month_index == 5:
            movement = register_movement(business, dict(category=categories[1], date=end,
                amount=Decimal("750.00"), description="Captura duplicada de demostración",
                reference=f"DEMO-CANCEL-{start:%Y%m}", payment_method="check", recurring=False))
            movement = cancel_movement(business, movement.pk)
            movement.cancelled_at = datetime.combine(end, datetime.min.time(), tzinfo=timezone.utc)
            movement.save(update_fields=["cancelled_at"])
            ctx.track(movement)
