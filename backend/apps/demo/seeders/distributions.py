from decimal import Decimal

from apps.businesses.services.distribution import preview_distribution, confirm_distribution, register_payment
from apps.businesses.services.financial_period import close_period
from apps.businesses.services.financial_summary import net_profit
from .data import demo_uuid


def seed_distributions(ctx, business, periods, key):
    for index, (start, end) in enumerate(periods):
        data = dict(period_start=start, period_end=end,
                    total=(net_profit(business, start, end) * Decimal("0.80")).quantize(Decimal("0.01")),
                    request_id=demo_uuid(f"{key}/distribution/{start}"))
        data["preview_token"] = preview_distribution(business, data)["preview_token"]
        distribution, _ = confirm_distribution(business, data)
        ctx.track(distribution)
        for allocation in distribution.allocations.order_by("pk"):
            ctx.track(allocation)
            # Periodos históricos liquidados; último periodo con saldos pendientes.
            ratio = Decimal("0.50") if index == 5 else Decimal("1.00")
            payment, _ = register_payment(business, allocation.pk, dict(
                date=end, amount=(allocation.amount * ratio).quantize(Decimal("0.01")),
                reference=f"DEMO-UTIL-{start:%Y%m}",
                request_id=demo_uuid(f"{key}/payment/{start}/{allocation.partner.person.email}")))
            ctx.track(payment)
        if index < 4:
            ctx.track(close_period(business, ctx.administrator, dict(period_start=start, period_end=end)))
