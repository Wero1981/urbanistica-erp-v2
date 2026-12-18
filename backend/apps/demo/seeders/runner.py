"""Orquestación atómica; no modifica catálogos, usuarios ni registros preexistentes."""

from datetime import date

from django.conf import settings
from django.core.management.base import CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.accounts.permissions import role_code
from apps.businesses.models import BusinessType
from apps.locations.models import PostalCode
from apps.properties.models import PropertyType
from apps.demo.models import DemoSeed
from .audit import audit_companies, verify_manifest, require
from .bank_accounts import seed_bank_accounts
from .businesses import seed_businesses
from .companies import seed_company
from .context import SeedContext
from .data import COMPANIES, SEED_KEY, periods
from .distributions import seed_distributions
from .documents import seed_documents
from .movements import seed_categories, seed_movements
from .participations import seed_participations
from .people import seed_people
from .properties import seed_properties
from .vehicles import seed_vehicles


def load_catalogs():
    property_codes = {item[0] for spec in COMPANIES for item in spec["properties"]}
    business_codes = {item[1] for spec in COMPANIES for item in spec["businesses"]}
    property_types = {
        item.code: item
        for item in PropertyType.objects.filter(code__in=property_codes, is_active=True)
    }
    business_types = {
        item.code: item
        for item in BusinessType.objects.filter(code__in=business_codes, is_active=True)
    }
    require(
        set(property_types) == property_codes
        and all(item.prefix for item in property_types.values()),
        "catálogo de inmuebles incompleto/inactivo",
    )
    require(
        set(business_types) == business_codes,
        "catálogo de negocios incompleto/inactivo",
    )
    locations = []

    for location in PostalCode.objects.order_by(
        "postal_code", "settlement", "pk"
    ).iterator():
        if (
            len(location.postal_code) == 5
            and location.postal_code.isascii()
            and location.postal_code.isdigit()
            and 0 < len(location.state) <= 100
            and 0 < len(location.settlement) <= 150
            and location.municipality
        ):
            locations.append(location)
        if len(locations) == 12:
            break
    require(
        bool(locations),
        "SEPOMEX vacío o sin domicilios compatibles; importe el catálogo existente",
    )
    return property_types, business_types, locations


def seed_demo(administrator, as_of=None, dry_run=False):

    environment = getattr(settings, "APP_ENV", "production")

    if environment not in {"development", "staging"}:
        raise CommandError(
            "No se permite generar datos de demostración "
            f"en el ambiente '{environment}'."
        )

    if not getattr(settings, "DEMO_SEED_ENABLED", False):
        raise CommandError("Generador deshabilitado. Configure DEMO_SEED_ENABLED=true.")

    ctx = None

    try:
        with transaction.atomic(durable=True):
            # El rol único serializa ejecuciones incluso si indican administradores distintos.
            role = (
                Role.objects.select_for_update().filter(code=Role.ADMINISTRADOR).first()
            )
            user = (
                User.objects.select_for_update()
                .select_related("role")
                .filter(username=administrator)
                .first()
            )

            if role is None or role_code(user) != Role.ADMINISTRADOR:
                raise CommandError(
                    "Indique con --admin un usuario existente, activo y con rol administrador. No se crean ni elevan usuarios."
                )

            existing = DemoSeed.objects.select_for_update().filter(key=SEED_KEY).first()

            if existing:
                if as_of and existing.as_of != as_of:
                    raise CommandError(
                        "La demostración ya tiene otra fecha de referencia. No se reescriben periodos históricos."
                    )
                companies = verify_manifest(existing)
                return {
                    "created": False,
                    "dry_run": dry_run,
                    "as_of": existing.as_of,
                    "companies": [company.prefix for company in companies],
                    "records": len(existing.manifest["records"]),
                }
            reference = as_of or timezone.localdate()

            if reference < date(2021, 1, 1) or reference > timezone.localdate():
                raise CommandError(
                    "--as-of debe estar entre 2021-01-01 y la fecha actual."
                )

            ctx = SeedContext(user, reference, dry_run)
            property_types, business_types, locations = load_catalogs()
            months = periods(reference)
            seed = DemoSeed.objects.create(
                key=SEED_KEY, as_of=reference, administrator=user
            )
            companies = []
            for index, spec in enumerate(COMPANIES, 1):
                company = seed_company(ctx, spec, index, locations)
                partners, representative = seed_people(ctx, company, spec)
                seed_bank_accounts(ctx, company, spec["bank_count"], index)
                properties = seed_properties(
                    ctx, company, spec, locations, property_types, months[0][0]
                )
                seed_vehicles(ctx, company, index, months[0][0], locations[0])
                businesses = seed_businesses(
                    ctx, company, spec, properties, business_types
                )
                categories = seed_categories(ctx, company)
                for business_index, business in enumerate(businesses, 1):
                    seed_participations(ctx, business, partners, months[0][0])
                    seed_movements(ctx, business, categories, months, business_index)
                    seed_distributions(
                        ctx,
                        business,
                        months,
                        f"{company.prefix}/business/{business_index}",
                    )
                seed_documents(
                    ctx, company, partners, representative, properties, businesses
                )
                companies.append(company)
            audit_companies(companies)
            seed.manifest = ctx.manifest()
            seed.full_clean()
            seed.save(update_fields=["manifest"])
            verify_manifest(seed, check_files=not dry_run)
            result = {
                "created": True,
                "dry_run": dry_run,
                "as_of": reference,
                "companies": [company.prefix for company in companies],
                "records": len(ctx.records),
            }

            if dry_run:
                transaction.set_rollback(True)

        return result
    except BaseException:
        if ctx is not None:
            ctx.cleanup()
        raise
