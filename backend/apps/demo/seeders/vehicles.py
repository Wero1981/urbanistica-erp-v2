"""Vehículos, adquisiciones y pagos; misma convención patrimonial del módulo."""
from datetime import timedelta
from decimal import Decimal
from django.db.models import Q

from apps.properties.models import Asset, AssetOperation, Vehicle, VehiclePayment
from apps.properties.services.vehicle_identifier import generate_vehicle_identifier
from .data import MARKER, demo_uuid


def seed_vehicles(ctx, company, company_index, first_period, location):
    result = []
    for index, (brand, model, kind, color) in enumerate((
        ("Toyota", "Hilux", "Pickup", "Blanco"), ("Nissan", "Urvan", "Van", "Plata")), 1):
        vin = f"DEMO{company_index:02d}{index:011d}"
        plates = f"DM-{company_index}{index}-000"
        ctx.collision(Vehicle.objects.filter(Q(vin=vin) | Q(plates=plates)), "vehículo")
        asset = ctx.create(Asset, company=company, code=generate_vehicle_identifier(company),
                           name=f"{brand} {model} DEMO", category=Asset.Category.VEHICLE, description=MARKER)
        value = Decimal("450000.00") + Decimal(index) * Decimal("85000.00")
        acquisition = first_period - timedelta(days=60)
        vehicle = ctx.create(Vehicle, asset=asset, vehicle_type=kind, brand=brand, model=model,
                             year=acquisition.year - 1, vin=vin, plates=plates, color=color,
                             acquisition_date=acquisition, seller="Distribuidora Automotriz Demostración",
                             initial_value=value, registration_state=location.state, notes=MARKER)
        ctx.create(AssetOperation, asset=asset, kind="acquisition", date=acquisition, amount=value,
                   counterparty=vehicle.seller, reference=f"DEMO-FACT-{company.prefix}-{index}", description=MARKER)
        for part in range(2):
            ctx.create(VehiclePayment, id=demo_uuid(f"{company.prefix}/vehicle/{index}/payment/{part}"),
                       vehicle=vehicle, method="transfer", bank="Banco Demostración", date=acquisition + timedelta(days=part * 10),
                       amount=value / Decimal("2"), reference=f"DEMO-VEH-{index}-{part}")
        result.append(vehicle)
    return result
