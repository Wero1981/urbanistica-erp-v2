"""Actualiza el catálogo financiero de las empresas de demostración."""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.businesses.models import FinancialCategory
from apps.businesses.services.financial_category import (
    initialize_financial_categories,
)

from apps.demo.models import DemoSeed
from apps.demo.seeders.audit import verify_manifest
from apps.demo.seeders.context import snapshot
from apps.demo.seeders.data import SEED_KEY
from django.db.models import Q

from apps.businesses.services.financial_category import (
    INCOME_CATEGORIES,
    EXPENSE_CATEGORIES,
)


CATEGORY_MAPPING = (
    (
        "DEMO Ingresos por servicios",
        "Prestación de servicios",
        FinancialCategory.Kind.INCOME,
    ),
    (
        "DEMO Mantenimiento",
        "Mantenimiento",
        FinancialCategory.Kind.EXPENSE,
    ),
    (
        "DEMO Administración",
        "Administración",
        FinancialCategory.Kind.EXPENSE,
    ),
)


class Command(BaseCommand):
    help = "Actualiza las categorías financieras de las empresas DEMO."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Simula los cambios sin guardarlos.",
        )

    @transaction.atomic
    def handle(self, *args, **options):

        environment = getattr(settings, "APP_ENV", "production")

        if environment not in {"development", "staging"}:
            raise CommandError("Operación no permitida en este ambiente.")

        if not getattr(settings, "DEMO_SEED_ENABLED", False):
            raise CommandError("El generador DEMO está deshabilitado.")

        seed = DemoSeed.objects.select_for_update().filter(key=SEED_KEY).first()

        if seed is None:
            raise CommandError("No existe una demostración registrada.")

        # Verificar la integridad antes de modificar información.
        companies = verify_manifest(
            seed,
            allow_additional_records=True,
        )

        created_total = 0
        renamed_total = 0

        for company in companies:
            renamed = 0

            for old_name, new_name, kind in CATEGORY_MAPPING:
                category = FinancialCategory.objects.filter(
                    company=company,
                    name=old_name,
                    kind=kind,
                ).first()

                if category is None:
                    continue

                collision = (
                    FinancialCategory.objects.filter(
                        company=company,
                        name=new_name,
                        kind=kind,
                    )
                    .exclude(pk=category.pk)
                    .exists()
                )

                if collision:
                    raise CommandError(f"Categoría duplicada: {new_name}.")

                category.name = new_name
                category.full_clean()
                category.save(update_fields=["name"])

                renamed += 1

            created = initialize_financial_categories(company)

            created_total += created
            renamed_total += renamed

            self.stdout.write(
                f"{company.prefix}: {renamed} actualizadas, {created} nuevas."
            )

        # Conservar todos los registros ajenos a las categorías.
        category_label = FinancialCategory._meta.label_lower

        records = [
            row for row in seed.manifest["records"] if row["model"] != category_label
        ]

        # Incorporar las categorías actualizadas al manifiesto.

        categories = (
            FinancialCategory.objects.filter(
                company__in=companies,
            )
            .filter(
                Q(
                    kind=FinancialCategory.Kind.INCOME,
                    name__in=INCOME_CATEGORIES,
                )
                | Q(
                    kind=FinancialCategory.Kind.EXPENSE,
                    name__in=EXPENSE_CATEGORIES,
                )
            )
            .order_by("pk")
        )

        records.extend(snapshot(category) for category in categories)

        seed.manifest = {
            **seed.manifest,
            "records": records,
        }

        seed.full_clean()
        seed.save(update_fields=["manifest"])

        # Verificar nuevamente registros, documentos y finanzas.
        verify_manifest(
            seed,
            allow_additional_records=True,
        )

        if options["dry_run"]:
            transaction.set_rollback(True)

            self.stdout.write(
                self.style.WARNING("Simulación correcta. No se guardaron cambios.")
            )

        else:
            self.stdout.write(
                self.style.SUCCESS("Categorías actualizadas correctamente.")
            )

        self.stdout.write(f"Categorías renombradas: {renamed_total}")

        self.stdout.write(f"Categorías nuevas: {created_total}")

        self.stdout.write(f"Registros del manifiesto: {len(records)}")
