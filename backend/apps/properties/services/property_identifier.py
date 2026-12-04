"""Servicio de generación de identificadores patrimoniales."""

from django.core.exceptions import ValidationError
from django.db import transaction

from apps.companies.models import Company
from apps.properties.models import (
    Asset,
    PropertyType,
    PropertySequence,
)


def validate_identifier_configuration(
    company: Company,
    property_type: PropertyType,
) -> None:
    """Valida la configuración necesaria para generar identificadores."""

    if not company.is_active:
        raise ValidationError(
            "La empresa no se encuentra activa."
        )

    if not company.prefix:
        raise ValidationError(
            "La empresa no tiene iniciales configuradas."
        )

    if not property_type.is_active:
        raise ValidationError(
            "El tipo de inmueble no se encuentra activo."
        )

    if not property_type.prefix:
        raise ValidationError(
            "El tipo de inmueble no tiene iniciales configuradas."
        )


@transaction.atomic
def generate_property_identifier(
    company: Company,
    property_type: PropertyType,
) -> str:
    """Genera un identificador patrimonial único por empresa."""

    validate_identifier_configuration(
        company,
        property_type,
    )

    # Obtener o inicializar el consecutivo y bloquearlo.
    sequence, _ = (
        PropertySequence.objects
        .select_for_update()
        .get_or_create(
            company=company,
            property_type=property_type,
            defaults={"last_number": 0},
        )
    )

    while True:
        sequence.last_number += 1

        identifier = (
            f"{company.prefix}-"
            f"{property_type.prefix}-"
            f"{sequence.last_number:04d}"
        )

        # Evitar colisiones con identificadores anteriores.
        if not Asset.objects.filter(
            company=company,
            code=identifier,
        ).exists():
            break

    sequence.save(update_fields=["last_number"])

    return identifier
