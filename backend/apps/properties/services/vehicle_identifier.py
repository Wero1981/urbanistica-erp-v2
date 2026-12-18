"""Consecutivo de vehículos compartido por el registro habitual y la demostración."""
from django.db import connection

from apps.companies.models import Company
from apps.properties.models import Asset


def generate_vehicle_identifier(company):
    """El llamador debe conservar la transacción hasta guardar el bien."""
    if not connection.in_atomic_block:
        raise RuntimeError("El identificador vehicular requiere una transacción atómica.")
    company = Company.objects.select_for_update().get(pk=company.pk)
    prefix = f"{company.prefix or 'EMP'}-VEH-"
    number = 1
    while Asset.objects.filter(company=company, code=f"{prefix}{number:04d}").exists():
        number += 1
    return f"{prefix}{number:04d}"
