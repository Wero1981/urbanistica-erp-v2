"""Carga inicial del catálogo de tipos de negocios."""

from django.db import migrations


BUSINESS_TYPES = [
    ("hotel", "Hotel"),
    ("parking", "Estacionamiento"),
    ("school", "Escuela"),
    ("pharmacy", "Farmacia"),
    ("restaurant", "Restaurante"),
    ("commercial", "Comercio"),
    ("rental", "Arrendamiento"),
    ("telecommunications", "Telecomunicaciones"),
    ("advertising", "Publicidad"),
    ("agriculture", "Agricultura"),
    ("livestock", "Ganadería"),
    ("services", "Servicios"),
    ("other", "Otro"),
]


def seed_business_types(apps, schema_editor):
    """Registrar los tipos iniciales de negocios."""

    BusinessType = apps.get_model("businesses", "BusinessType")

    for code, name in BUSINESS_TYPES:
        BusinessType.objects.using(
            schema_editor.connection.alias
        ).get_or_create(
            code=code,
            defaults={
                "name": name,
                "is_active": True,
            },
        )


class Migration(migrations.Migration):

    dependencies = [
        ("businesses", "0002_business_type"),
    ]

    operations = [
        migrations.RunPython(
            seed_business_types,
            migrations.RunPython.noop,
        ),
    ]
