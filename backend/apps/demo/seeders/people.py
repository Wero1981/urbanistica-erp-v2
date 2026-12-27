"""Personas ficticias distintas por empresa; un socio conserva sus dos roles."""
from decimal import Decimal
from django.db.models import Q

from apps.companies.models import Person, CompanyPartner, CompanyRepresentative
from apps.companies.serializers import PersonSerializer
from apps.companies.validators import curp_check_digit
from .data import INCORPORATION, MARKER


def seed_person(ctx, company, index, first_name, last_name):
    identity = (1 if company.prefix == "DEMOENC" else 2) * 10 + index
    base = f"DEMO850101HDFX{company.prefix[-1]}X{index}"
    data = dict(person_type="fisica", first_name=first_name, last_name=last_name,
                rfc=f"DEMO850101D{identity:02d}", curp=f"{base}{curp_check_digit(base)}",
                email=f"persona{index}@{company.prefix.lower()}.example.test",
                phone=f"55000000{identity:02d}", nationality="Mexicana", notes=MARKER)
    ctx.collision(Person.objects.filter(Q(rfc=data["rfc"]) | Q(curp=data["curp"]) | Q(email=data["email"])), "persona ficticia")
    serializer = PersonSerializer(data=data)
    serializer.is_valid(raise_exception=True)
    return ctx.create(Person, **serializer.validated_data)


def seed_people(ctx, company, spec):
    partners = []
    for index, (first_name, last_name, percentage) in enumerate(spec["people"], 1):
        person = seed_person(ctx, company, index, first_name, last_name)
        partners.append(ctx.create(CompanyPartner, company=company, person=person,
                                    ownership_percentage=Decimal(percentage),
                                    contribution_amount=Decimal(percentage) * Decimal("100000.00"),
                                    start_date=INCORPORATION, notes=MARKER))
    person = partners[0].person if company.prefix == "DEMOENC" else seed_person(
        ctx, company, 5, "Patricia", "Fuentes Navarro")
    representative = ctx.create(
        CompanyRepresentative, company=company, person=person, position="Representante legal",
        powers_description="Poder general para actos de administración, pleitos y cobranzas; "
                           "actos de dominio sujetos a autorización de la asamblea. " + MARKER,
        power_deed_number=f"{company.prefix}-PODER-001", start_date=INCORPORATION, notes=MARKER)
    return partners, representative
