"""Comprueba la procedencia, integridad, aislamiento y conciliación financiera."""
from decimal import Decimal

from django.apps import apps
from django.core.management.base import CommandError
from django.db.models import Q, Sum

from apps.businesses.models import Business, Participation, Allocation, FinancialMovement
from apps.businesses.services.financial_summary import net_profit
from apps.companies.models import Company, CompanyPartner, CompanyRepresentative
from apps.companies.services.documents import CompanyDocumentStorage
from apps.properties.models import Property, Vehicle
from apps.properties.services.documents import PropertyDocumentStorage
from .context import digest, snapshot


def require(condition, message):
    if not condition:
        raise CommandError(f"Demostración inconsistente: {message}. Se abortó sin sobrescribir datos.")


def audit_companies(companies):
    for company in companies:
        partners = company.partners.all()
        require(partners.aggregate(total=Sum("ownership_percentage"))["total"] == Decimal("100"), "capital social")
        require(partners.aggregate(total=Sum("contribution_amount"))["total"] == Decimal("10000000"), "aportaciones")
        for model in (Property, Vehicle):
            for item in model.objects.filter(asset__company=company):
                require(item.payments.aggregate(total=Sum("amount"))["total"] == item.initial_value, "pagos de adquisición")
        for business in Business.objects.filter(company=company):
            require(not business.properties.exclude(asset__company=company).exists(), "inmueble de otra empresa")
            require(not business.participations.exclude(partner__company=company).exists(), "socio de otra empresa")
            require(business.participations.aggregate(total=Sum("percentage"))["total"] == Decimal("100"), "participaciones del negocio")
            for movement in business.movements.select_related("category", "property__asset"):
                require(movement.category.company_id == company.pk, "categoría de otra empresa")
                require(not movement.property_id or business.properties.filter(pk=movement.property_id).exists(), "movimiento ajeno al negocio")
            for distribution in business.distributions.all():
                require(distribution.total <= net_profit(business, distribution.period_start, distribution.period_end), "reparto sin utilidad")
                require(distribution.allocations.aggregate(total=Sum("amount"))["total"] == distribution.total, "asignaciones del reparto")
                for allocation in distribution.allocations.select_related("participation", "partner"):
                    require(allocation.partner.company_id == company.pk and allocation.participation.business_id == business.pk
                            and allocation.participation.partner_id == allocation.partner_id, "asignación de otra empresa")
                    paid = allocation.payments.aggregate(total=Sum("amount"))["total"] or Decimal("0")
                    require(Decimal("0") <= paid <= allocation.amount, "pago superior al reparto")
                    require(not allocation.payments.filter(date__lt=distribution.period_end).exists(), "fecha de pago")


def verify_manifest(seed, check_files=True):
    records = seed.manifest.get("records", [])
    require(bool(records), "manifiesto vacío")
    owned = {}
    companies = []
    for row in records:
        model = apps.get_model(row["model"])
        instance = model.objects.filter(pk=row["pk"]).first()
        require(instance is not None and snapshot(instance) == row, f"registro alterado o ausente {row['model']}:{row['pk']}")
        owned.setdefault(model, set()).add(str(instance.pk))
        if model is Company:
            companies.append(instance)
    require({company.prefix for company in companies} == {"DEMOENC", "DEMOALT"}, "empresas del manifiesto")
    # También detectar registros agregados por terceros, incluso en relaciones inversas.
    company_ids = [company.pk for company in companies]
    for model in apps.get_models():
        if model._meta.app_label not in {"companies", "properties", "businesses"}:
            continue
        fields = {field.name for field in model._meta.fields}
        paths = []
        for field, path in (("company", "company_id"), ("asset", "asset__company_id"),
                            ("business", "business__company_id"), ("distribution", "distribution__business__company_id"),
                            ("allocation", "allocation__distribution__business__company_id"),
                            ("property", "property__asset__company_id"), ("vehicle", "vehicle__asset__company_id")):
            if field in fields:
                paths.append(path)
        if not paths:
            continue
        scope = Q()
        for path in paths:
            scope |= Q(**{f"{path}__in": company_ids})
        actual = {str(pk) for pk in model.objects.filter(scope).values_list("pk", flat=True)}
        require(actual == owned.get(model, set()), f"registros ajenos dentro de {model._meta.label_lower}")
    people_ids = [partner.person_id for partner in CompanyPartner.objects.filter(company_id__in=company_ids)]
    people_ids += list(CompanyRepresentative.objects.filter(company_id__in=company_ids).values_list("person_id", flat=True))
    for model in (CompanyPartner, CompanyRepresentative):
        require(not model.objects.filter(person_id__in=people_ids).exclude(company_id__in=company_ids).exists(), "persona compartida con empresa ajena")
    require(not Participation.objects.filter(partner__company_id__in=company_ids).exclude(business__company_id__in=company_ids).exists(), "participación externa")
    require(not Allocation.objects.filter(partner__company_id__in=company_ids).exclude(distribution__business__company_id__in=company_ids).exists(), "asignación externa")
    require(not FinancialMovement.objects.filter(category__company_id__in=company_ids).exclude(business__company_id__in=company_ids).exists(), "categoría utilizada externamente")
    require(not Business.objects.exclude(company_id__in=company_ids).filter(properties__asset__company_id__in=company_ids).exists(), "inmueble utilizado externamente")
    if check_files:
        for entry in seed.manifest.get("files", []):
            storage = apps.get_model(entry["model"])._meta.get_field(entry["field"]).storage
            require(type(storage) in (CompanyDocumentStorage, PropertyDocumentStorage), "almacenamiento no local")
            try:
                with storage.open(entry["name"], "rb") as file:
                    require(digest(file.read()) == entry["sha256"], "archivo alterado")
            except OSError as exc:
                raise CommandError("Falta un archivo de demostración; no se regeneró ni sobrescribió.") from exc
    audit_companies(companies)
    return companies
