from django.utils import timezone


def evaluate(company, emit, now):
    today = timezone.localdate(now)
    if not company.addresses.filter(is_active=True, is_primary=True).exists():
        emit("COMPANY_NO_ADDRESS", company, company.name)
    if not company.bank_accounts.filter(is_active=True).exists():
        emit("COMPANY_NO_BANK", company, company.name)

    for relations, code in ((company.partners, "PARTNER"), (company.representatives, "REPRESENTATIVE")):
        current = []
        for item in relations.filter(is_active=True):
            if item.start_date and item.start_date > today:
                continue
            if item.end_date:
                emit(code + "_EXPIRING", item, f"Registro #{item.pk}", item.end_date)
                if item.end_date < today:
                    continue
            current.append(item)
        if code == "REPRESENTATIVE" and not current:
            emit("COMPANY_NO_REPRESENTATIVE", company, company.name)
        if code == "PARTNER" and current:
            total = sum(p.ownership_percentage or 0 for p in current)
            if total != 100 or any(p.ownership_percentage is None for p in current):
                emit("PARTNER_PERCENTAGE", company, f"Participación registrada: {total} %")

    for kind, code in (("fiel", "FIEL_EXPIRING"), ("sello", "SEAL_EXPIRING")):
        # Un certificado renovado sustituye al anterior cuando inicia su vigencia.
        documents = company.documents.filter(is_active=True, document_type=kind, valid_until__isnull=False)
        latest = documents.exclude(valid_from__gt=now).order_by("-valid_until", "-pk").first()
        if latest:
            emit(code, latest, company.name, timezone.localdate(latest.valid_until), latest.valid_until <= now)
