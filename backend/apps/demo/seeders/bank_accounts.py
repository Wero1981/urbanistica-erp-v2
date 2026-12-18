"""Cuentas ficticias con CLABE estructuralmente válida, sin conexión bancaria."""
from django.db.models import Q

from apps.companies.models import CompanyBankAccount
from apps.companies.serializers import CompanyBankAccountSerializer
from .data import MARKER


def seed_bank_accounts(ctx, company, count, company_index):
    for index in range(1, count + 1):
        number = f"999{company_index:02d}{index:06d}"
        base = f"999000{number}"
        checksum = (10 - sum((int(digit) * (3, 7, 1)[pos % 3]) % 10
                             for pos, digit in enumerate(base)) % 10) % 10
        clabe = base + str(checksum)
        ctx.collision(CompanyBankAccount.objects.filter(Q(account_number=number) | Q(clabe=clabe)), "cuenta bancaria")
        serializer = CompanyBankAccountSerializer(data=dict(
            company=company.pk, bank_name=f"Banco Demostración {index}", account_holder=company.name,
            account_number=number, clabe=clabe, currency="MXN", alias=f"DEMO Cuenta {index}", notes=MARKER))
        serializer.is_valid(raise_exception=True)
        ctx.create(CompanyBankAccount, **serializer.validated_data, card_last_four=f"{index:04d}")
