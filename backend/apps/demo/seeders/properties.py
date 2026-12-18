"""Inmuebles creados con el serializador y el consecutivo patrimonial existentes."""
from datetime import timedelta
from decimal import Decimal

from apps.properties.models import PropertySequence
from apps.properties.serializers import PropertySerializer
from .data import MARKER, demo_uuid


def seed_properties(ctx, company, spec, locations, kinds, first_period):
    result = []
    acquisition = first_period - timedelta(days=90)
    for index, (code, name, land, construction, levels) in enumerate(spec["properties"], 1):
        location = locations[(index - 1) % len(locations)]
        value = Decimal("1500000.00") + Decimal(index) * Decimal("375000.00")
        payments = [dict(id=str(demo_uuid(f"{company.prefix}/property/{index}/payment/{part}")),
                         method=method, bank="Banco Demostración", date=acquisition + timedelta(days=part * 15),
                         amount=(value * ratio).quantize(Decimal("0.01")))
                    for part, (method, ratio) in enumerate((("transfer", Decimal("0.40")), ("check", Decimal("0.60"))))]
        serializer = PropertySerializer(data=dict(
            asset=dict(name=name, description=MARKER), property_type=kinds[code].pk,
            postal_code=location.postal_code, state=location.state, municipality=location.municipality,
            neighborhood=location.settlement, street=f"Paseo Demostración {index}", exterior_number=str(200 + index),
            interior_number="A" if levels else "", land_area=Decimal(land), construction_area=Decimal(construction),
            levels=levels, physical_details=("Predio sin construcción; acceso por camino y delimitación perimetral."
                if not levels else f"{levels} niveles; servicios de agua y electricidad; sanitarios, estacionamiento y área de servicio."),
            cadastral_key=f"{company.prefix}-CAT-{index:04d}", acquisition_date=acquisition,
            seller="Inmobiliaria Vendedora Demostración", initial_value=value,
            deed_number=f"{company.prefix}-ESC-{index:04d}", public_registry=f"Folio DEMO-{company.prefix}-{index}",
            notary_number="999", notary_name="Gabriela Notaría Demostración", payments=payments))
        serializer.is_valid(raise_exception=True)
        item = serializer.save(company=company)
        ctx.track(item.asset)
        ctx.track(item)
        for payment in item.payments.all():
            ctx.track(payment)
        result.append(item)
    for sequence in PropertySequence.objects.filter(company=company):
        ctx.track(sequence)
    return result
