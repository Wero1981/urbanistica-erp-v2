"""Comprueba la procedencia, integridad, aislamiento y conciliación financiera."""

from decimal import Decimal

from django.apps import apps
from django.core.management.base import CommandError
from django.db.models import Q, Sum

from apps.businesses.models import (
    Business,
    Participation,
    Allocation,
    FinancialMovement,
)

from apps.businesses.services.financial_summary import net_profit

from apps.companies.models import (
    Company,
    CompanyPartner,
    CompanyRepresentative,
)

from apps.companies.services.documents import CompanyDocumentStorage

from apps.properties.models import Property, Vehicle
from apps.properties.services.documents import PropertyDocumentStorage

from .context import digest, snapshot


def require(condition, message):
    """Detiene la operación cuando existe una inconsistencia."""

    if not condition:
        raise CommandError(
            f"Demostración inconsistente: {message}. Se abortó sin sobrescribir datos."
        )


def audit_companies(companies, business_ids=None):
    """Verifica la integridad patrimonial y financiera de las empresas."""

    for company in companies:
        # Validar capital social.
        partners = company.partners.all()

        require(
            partners.aggregate(total=Sum("ownership_percentage"))["total"]
            == Decimal("100"),
            "capital social",
        )

        require(
            partners.aggregate(total=Sum("contribution_amount"))["total"]
            == Decimal("10000000"),
            "aportaciones",
        )

        # Validar pagos de adquisición de inmuebles y vehículos.
        for model in (Property, Vehicle):
            for item in model.objects.filter(asset__company=company):
                require(
                    item.payments.aggregate(total=Sum("amount"))["total"]
                    == item.initial_value,
                    "pagos de adquisición",
                )

        # Seleccionar los negocios que se deben auditar.
        businesses = Business.objects.filter(company=company)

        # Durante una actualización controlada, auditar únicamente
        # los negocios originales registrados en el manifiesto.
        if business_ids is not None:
            businesses = businesses.filter(pk__in=business_ids)

        for business in businesses:
            # Validar propiedades relacionadas.
            require(
                not business.properties.exclude(asset__company=company).exists(),
                "inmueble de otra empresa",
            )

            # Validar socios relacionados.
            require(
                not business.participations.exclude(partner__company=company).exists(),
                "socio de otra empresa",
            )

            # Validar porcentajes de participación.
            require(
                business.participations.aggregate(total=Sum("percentage"))["total"]
                == Decimal("100"),
                f"participaciones del negocio {business.name}",
            )

            # Validar movimientos financieros.
            movements = business.movements.select_related(
                "category",
                "property__asset",
            )

            for movement in movements:
                require(
                    movement.category.company_id == company.pk,
                    "categoría de otra empresa",
                )

                require(
                    not movement.property_id
                    or business.properties.filter(pk=movement.property_id).exists(),
                    "movimiento ajeno al negocio",
                )

            # Validar repartos de utilidades.
            for distribution in business.distributions.all():
                profit = net_profit(
                    business,
                    distribution.period_start,
                    distribution.period_end,
                )

                require(
                    distribution.total <= profit,
                    "reparto sin utilidad",
                )

                require(
                    distribution.allocations.aggregate(total=Sum("amount"))["total"]
                    == distribution.total,
                    "asignaciones del reparto",
                )

                allocations = distribution.allocations.select_related(
                    "participation",
                    "partner",
                )

                for allocation in allocations:
                    require(
                        allocation.partner.company_id == company.pk
                        and allocation.participation.business_id == business.pk
                        and allocation.participation.partner_id
                        == allocation.partner_id,
                        "asignación de otra empresa",
                    )

                    paid = allocation.payments.aggregate(total=Sum("amount"))[
                        "total"
                    ] or Decimal("0")

                    require(
                        Decimal("0") <= paid <= allocation.amount,
                        "pago superior al reparto",
                    )

                    require(
                        not allocation.payments.filter(
                            date__lt=distribution.period_end
                        ).exists(),
                        "fecha de pago",
                    )


def verify_manifest(
    seed,
    check_files=True,
    allow_additional_records=False,
):
    """Verifica los registros originales y documentos de demostración."""

    records = seed.manifest.get("records", [])

    require(
        bool(records),
        "manifiesto vacío",
    )

    owned = {}
    companies = []

    # Verificar existencia e integridad de los registros originales.
    for row in records:
        model = apps.get_model(row["model"])

        instance = model.objects.filter(pk=row["pk"]).first()

        require(
            instance is not None and snapshot(instance) == row,
            f"registro alterado o ausente {row['model']}:{row['pk']}",
        )

        owned.setdefault(
            model,
            set(),
        ).add(str(instance.pk))

        if model is Company:
            companies.append(instance)

    # Verificar las empresas autorizadas de demostración.
    require(
        {company.prefix for company in companies} == {"DEMOENC", "DEMOALT"},
        "empresas del manifiesto",
    )

    company_ids = [company.pk for company in companies]

    # Detectar registros adicionales o faltantes.
    for model in apps.get_models():
        if model._meta.app_label not in {
            "companies",
            "properties",
            "businesses",
        }:
            continue

        fields = {field.name for field in model._meta.fields}

        paths = []

        relations = (
            ("company", "company_id"),
            ("asset", "asset__company_id"),
            ("business", "business__company_id"),
            (
                "distribution",
                "distribution__business__company_id",
            ),
            (
                "allocation",
                "allocation__distribution__business__company_id",
            ),
            ("property", "property__asset__company_id"),
            ("vehicle", "vehicle__asset__company_id"),
        )

        for field, path in relations:
            if field in fields:
                paths.append(path)

        if not paths:
            continue

        scope = Q()

        for path in paths:
            scope |= Q(**{f"{path}__in": company_ids})

        actual = {
            str(pk)
            for pk in model.objects.filter(scope).values_list(
                "pk",
                flat=True,
            )
        }

        expected = owned.get(
            model,
            set(),
        )

        if allow_additional_records:
            # Permitir registros nuevos de pruebas, pero exigir
            # que todos los registros originales permanezcan.
            require(
                expected.issubset(actual),
                f"registros faltantes dentro de {model._meta.label_lower}",
            )

        else:
            # El generador original conserva la validación estricta.
            require(
                actual == expected,
                f"registros ajenos dentro de {model._meta.label_lower}",
            )

    # Verificar que las personas no estén relacionadas
    # con empresas externas a la demostración.
    people_ids = [
        partner.person_id
        for partner in CompanyPartner.objects.filter(company_id__in=company_ids)
    ]

    people_ids += list(
        CompanyRepresentative.objects.filter(company_id__in=company_ids).values_list(
            "person_id",
            flat=True,
        )
    )

    for model in (
        CompanyPartner,
        CompanyRepresentative,
    ):
        require(
            not model.objects.filter(person_id__in=people_ids)
            .exclude(company_id__in=company_ids)
            .exists(),
            "persona compartida con empresa ajena",
        )

    # Verificar participaciones externas.
    require(
        not Participation.objects.filter(partner__company_id__in=company_ids)
        .exclude(business__company_id__in=company_ids)
        .exists(),
        "participación externa",
    )

    # Verificar asignaciones externas.
    require(
        not Allocation.objects.filter(partner__company_id__in=company_ids)
        .exclude(distribution__business__company_id__in=company_ids)
        .exists(),
        "asignación externa",
    )

    # Verificar categorías utilizadas por empresas externas.
    require(
        not FinancialMovement.objects.filter(category__company_id__in=company_ids)
        .exclude(business__company_id__in=company_ids)
        .exists(),
        "categoría utilizada externamente",
    )

    # Verificar inmuebles relacionados con negocios externos.
    require(
        not Business.objects.exclude(company_id__in=company_ids)
        .filter(properties__asset__company_id__in=company_ids)
        .exists(),
        "inmueble utilizado externamente",
    )

    # Verificar integridad de documentos.
    if check_files:
        for entry in seed.manifest.get("files", []):
            model = apps.get_model(entry["model"])

            storage = model._meta.get_field(entry["field"]).storage

            require(
                type(storage)
                in (
                    CompanyDocumentStorage,
                    PropertyDocumentStorage,
                ),
                "almacenamiento no local",
            )

            try:
                with storage.open(
                    entry["name"],
                    "rb",
                ) as file:
                    require(
                        digest(file.read()) == entry["sha256"],
                        "archivo alterado",
                    )

            except OSError as exc:
                raise CommandError(
                    "Falta un archivo de demostración; no se regeneró ni sobrescribió."
                ) from exc

    # Ejecutar auditoría patrimonial y financiera.
    if allow_additional_records:
        # Auditar únicamente los negocios originales.
        business_ids = owned.get(
            Business,
            set(),
        )

        audit_companies(
            companies,
            business_ids=business_ids,
        )

    else:
        # Auditoría estricta para el generador original.
        audit_companies(companies)

    return companies
