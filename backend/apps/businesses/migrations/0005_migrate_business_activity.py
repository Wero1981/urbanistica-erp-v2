"""Relacionar los negocios existentes con el catálogo."""

from django.db import migrations


def migrate_business_activity(apps, schema_editor):
    """Asignar el tipo correspondiente a cada negocio."""

    Business = apps.get_model("businesses", "Business")
    BusinessType = apps.get_model("businesses", "BusinessType")

    db_alias = schema_editor.connection.alias

    business_types = dict(
        BusinessType.objects.using(db_alias).values_list(
            "code",
            "id",
        )
    )

    businesses = Business.objects.using(db_alias)

    # Verificar que todas las actividades existan en el catálogo.
    activities = set(
        businesses.values_list("activity", flat=True)
    )

    missing = activities - set(business_types)

    if missing:
        raise RuntimeError(
            f"Actividades sin tipo de negocio: {missing}"
        )

    # Asignar el tipo correspondiente a cada actividad.
    for code, type_id in business_types.items():
        businesses.filter(activity=code).update(
            business_type_id=type_id
        )


class Migration(migrations.Migration):

    dependencies = [
        ("businesses", "0004_add_business_type"),
    ]

    operations = [
        migrations.RunPython(
            migrate_business_activity,
            migrations.RunPython.noop,
        ),
    ]
