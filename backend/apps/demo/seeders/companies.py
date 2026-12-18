"""Empresas, domicilios SEPOMEX y contactos administrativos."""
from django.db.models import Q

from apps.companies.models import Company, CompanyAddress, CompanyContact
from .data import INCORPORATION, MARKER


def seed_company(ctx, spec, index, locations):
    ctx.collision(Company.objects.filter(
        Q(prefix=spec["prefix"]) | Q(rfc=spec["rfc"]) | Q(name=spec["name"])
        | Q(trade_name=spec["trade_name"])), spec["prefix"])
    company = ctx.create(
        Company, **{key: spec[key] for key in ("name", "trade_name", "prefix", "rfc")},
        company_type="moral", tax_regime="601", incorporation_date=INCORPORATION,
        incorporation_deed=f"DEMO-CONST-{index:03d}", notary_name="Gabriela Notaría Demostración",
        notary_number=str(900 + index), commercial_registry=f"DEMO-FM-{index:06d}",
        economic_activity="Administración, arrendamiento y explotación de bienes inmuebles.",
        website=f"https://{spec['prefix'].lower()}.example.test", notes=MARKER,
    )
    for offset, address_type in enumerate(("fiscal", "administrativo", "correspondencia")):
        location = locations[(index + offset) % len(locations)]
        ctx.create(CompanyAddress, company=company, address_type=address_type,
                   street=("Avenida de los Encinos", "Paseo Altavista")[index - 1],
                   exterior_number=str(100 + index * 10 + offset), interior_number=f"{offset + 1}A",
                   neighborhood=location.settlement, postal_code=location.postal_code,
                   municipality=location.municipality, state=location.state,
                   country="México", references=MARKER, is_primary=offset == 0)
    ctx.create(CompanyContact, company=company, name="Andrea Enlace Demostración",
               position="Coordinación administrativa", department="Administración",
               email=f"contacto@{company.prefix.lower()}.example.test", phone="5500000100",
               mobile="5500000101", is_primary=True, notes=MARKER)
    return company
