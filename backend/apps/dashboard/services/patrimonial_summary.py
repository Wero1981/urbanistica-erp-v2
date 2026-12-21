from decimal import Decimal

from django.db.models import Sum

from apps.properties.models.asset import Asset
from apps.properties.models.property import Property
from apps.properties.models.vehicle import Vehicle
from apps.companies.models.partner import CompanyPartner
from apps.businesses.models.business import Business
from django.db.models import Count, Sum


ZERO = Decimal("0.00")


def get_patrimonial_summary(company):
    """Obtiene el resumen patrimonial actual de la empresa."""

    properties = Property.objects.filter(
        asset__company=company,
        asset__status=Asset.Status.ACTIVE,
        asset__category=Asset.Category.PROPERTY,
    )

    vehicles = Vehicle.objects.filter(
        asset__company=company,
        asset__status=Asset.Status.ACTIVE,
        asset__category=Asset.Category.VEHICLE,
    )

    partners = CompanyPartner.objects.filter(
        company=company,
        is_active=True,
    )

    businesses = Business.objects.filter(
        company=company,
    )

    property_value = properties.aggregate(total=Sum("initial_value", default=ZERO))[
        "total"
    ]

    vehicle_value = vehicles.aggregate(total=Sum("initial_value", default=ZERO))[
        "total"
    ]

    return {
        "properties": {
            "count": properties.count(),
            "value": property_value,
            "without_value": properties.filter(initial_value__isnull=True).count(),
        },
        "vehicles": {
            "count": vehicles.count(),
            "value": vehicle_value,
            "without_value": vehicles.filter(initial_value__isnull=True).count(),
        },
        "partners": {
            "count": partners.count(),
        },
        "businesses": {
            "count": businesses.count(),
        },
        "total_value": property_value + vehicle_value,
    }


def get_property_distribution(company):
    """Agrupa los inmuebles activos por tipo de propiedad."""

    properties = Property.objects.filter(
        asset__company=company,
        asset__status=Asset.Status.ACTIVE,
        asset__category=Asset.Category.PROPERTY,
    )

    distribution = (
        properties.values(
            "property_type_id",
            "property_type__name",
        )
        .annotate(
            count=Count("id"),
            value=Sum("initial_value", default=ZERO),
        )
        .order_by("-value", "property_type__name")
    )

    return [
        {
            "id": item["property_type_id"],
            "name": item["property_type__name"],
            "count": item["count"],
            "value": item["value"],
        }
        for item in distribution
    ]
