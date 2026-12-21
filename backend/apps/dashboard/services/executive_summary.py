"""Consolidación de indicadores del dashboard ejecutivo."""

from .operating_summary import (
    get_financial_summary,
    get_monthly_summary,
    get_business_summary,
    get_expenses_by_category,
    get_recent_movements,
)

from .patrimonial_summary import (
    get_patrimonial_summary,
    get_property_distribution,
)

from .alerts import get_dashboard_alerts


def get_executive_summary(company, start_date, end_date):
    """Construye el resumen ejecutivo de la empresa."""

    operating = get_financial_summary(
        company,
        start_date,
        end_date,
    )

    patrimonial = get_patrimonial_summary(company)

    businesses = get_business_summary(
        company,
        start_date,
        end_date,
    )

    return {
        "company": {
            "id": company.pk,
        },
        "period": {
            "start_date": start_date,
            "end_date": end_date,
        },
        "operating": operating,
        "patrimonial": patrimonial,
        "monthly": get_monthly_summary(
            company,
            start_date,
            end_date,
        ),
        "businesses": businesses,
        "expense_categories": get_expenses_by_category(
            company,
            start_date,
            end_date,
        ),
        "recent_movements": get_recent_movements(
            company,
            start_date,
            end_date,
        ),
        "property_distribution": get_property_distribution(company),
        "alerts": get_dashboard_alerts(
            patrimonial,
            operating,
            businesses,
        ),
    }
