"""Eliminación explícita de datos exclusivos de una empresa inactiva."""

import json
import logging
from pathlib import Path

from django.core.files.storage import default_storage
from django.core.signing import Signer
from django.db import transaction
from django.db.models import Q
from rest_framework.exceptions import APIException, ValidationError

from apps.notifications.models import (
    NotificationRuleCompany,
    Notification,
    NotificationRead,
)
from apps.businesses.models import (
    Allocation,
    Business,
    Distribution,
    FinancialCategory,
    FinancialMovement,
    FinancialPeriodClose,
    Participation,
    Payment,
)
from apps.demo.models import DemoSeed
from apps.properties.models import (
    Asset,
    AssetOperation,
    Property,
    PropertyDocument,
    PropertyPayment,
    PropertySequence,
    Vehicle,
    VehiclePayment,
)
from ..models import (
    CompanyAddress,
    CompanyBankAccount,
    CompanyContact,
    CompanyDocument,
    CompanyPartner,
    CompanyRepresentative,
    Person,
)

from .documents import CompanyDocumentStorage

logger = logging.getLogger(__name__)
FILE_FIELDS = {
    CompanyDocument: "file",
    PropertyDocument: "file",
    FinancialMovement: "receipt",
    Participation: "agreement",
    Payment: "receipt",
}


class DeletionConflict(APIException):
    status_code = 409
    default_detail = (
        "Los datos cambiaron. Cierre el diálogo y vuelva a revisar el resumen."
    )


def deletion_groups(company):
    # Se incluyen también bajas lógicas, movimientos cancelados y vínculos históricos.
    partners = CompanyPartner.objects.filter(company=company)
    representatives = CompanyRepresentative.objects.filter(company=company)
    persons = (
        Person.objects.filter(
            Q(pk__in=partners.values("person_id"))
            | Q(pk__in=representatives.values("person_id"))
        )
        .exclude(
            pk__in=CompanyPartner.objects.exclude(company=company).values("person_id")
        )
        .exclude(
            pk__in=CompanyRepresentative.objects.exclude(company=company).values(
                "person_id"
            )
        )
    )
    # Primero las dependencias. Nunca se recorre hacia los catálogos o usuarios.
    return [
        (
            "Lecturas de alertas",
            NotificationRead.objects.filter(notification__company=company),
        ),
        ("Alertas", Notification.objects.filter(company=company)),
        (
            "Configuraciones de alertas",
            NotificationRuleCompany.objects.filter(company=company),
        ),
        (
            "Pagos de utilidades",
            Payment.objects.filter(allocation__distribution__business__company=company),
        ),
        (
            "Asignaciones",
            Allocation.objects.filter(distribution__business__company=company),
        ),
        ("Repartos", Distribution.objects.filter(business__company=company)),
        ("Participaciones", Participation.objects.filter(business__company=company)),
        (
            "Ingresos y gastos",
            FinancialMovement.objects.filter(business__company=company),
        ),
        (
            "Cierres financieros",
            FinancialPeriodClose.objects.filter(business__company=company),
        ),
        (
            "Vínculos con inmuebles",
            Business.properties.through.objects.filter(business__company=company),
        ),
        ("Negocios", Business.objects.filter(company=company)),
        ("Categorías financieras", FinancialCategory.objects.filter(company=company)),
        (
            "Documentos de inmuebles",
            PropertyDocument.objects.filter(property__asset__company=company),
        ),
        (
            "Pagos de inmuebles",
            PropertyPayment.objects.filter(property__asset__company=company),
        ),
        (
            "Pagos de vehículos",
            VehiclePayment.objects.filter(vehicle__asset__company=company),
        ),
        (
            "Operaciones patrimoniales",
            AssetOperation.objects.filter(asset__company=company),
        ),
        ("Inmuebles", Property.objects.filter(asset__company=company)),
        ("Vehículos", Vehicle.objects.filter(asset__company=company)),
        ("Activos patrimoniales", Asset.objects.filter(company=company)),
        ("Consecutivos", PropertySequence.objects.filter(company=company)),
        ("Documentos empresariales", CompanyDocument.objects.filter(company=company)),
        ("Cuentas bancarias", CompanyBankAccount.objects.filter(company=company)),
        ("Domicilios", CompanyAddress.objects.filter(company=company)),
        ("Contactos", CompanyContact.objects.filter(company=company)),
        ("Socios", partners),
        ("Representantes legales", representatives),
        ("Personas exclusivas", persons),
    ]


def exclusive_files(records):
    """Excluye rutas aún referenciadas, incluso desde otro tipo de documento."""
    files = {}
    for model, field in FILE_FIELDS.items():
        storage = model._meta.get_field(field).storage
        for _, name in records[model]:
            if name:
                files[(storage.location, name)] = storage
    if not files:
        return files
    for model, field in FILE_FIELDS.items():
        storage = model._meta.get_field(field).storage
        names = [name for root, name in files if root == storage.location]
        ids = [row[0] for row in records[model]]
        shared = model.objects.exclude(pk__in=ids).filter(**{field + "__in": names})
        for name in shared.values_list(field, flat=True):
            files.pop((storage.location, name), None)
    return files


def build_plan(company, user, *, lock=False):
    if company.is_active:
        raise DeletionConflict("Desactive la empresa antes de eliminarla.")
    records = {}
    counts = {}
    for label, rows in deletion_groups(company):
        if lock:
            rows = rows.select_for_update()
        model = rows.model
        fields = ["pk"]
        if model in FILE_FIELDS:
            fields.append(FILE_FIELDS[model])
        records[model] = list(rows.order_by("pk").values_list(*fields))
        if records[model]:
            counts[label] = len(records[model])
    files = exclusive_files(records)
    if files:
        counts["Archivos exclusivos"] = len(files)
    snapshot = [
        user.pk,
        company.pk,
        company.name,
        company.updated_at,
        [(model._meta.label_lower, rows) for model, rows in records.items()],
        sorted(files),
    ]
    token = Signer(salt="companies.permanent-delete").signature(
        json.dumps(snapshot, default=str)
    )
    return {"counts": counts, "token": token}, records, files


def remove_demo_snapshots(company, records, files):
    """Retira del manifiesto solo las copias de los registros eliminados."""
    for seed in DemoSeed.objects.select_for_update():
        rows = seed.manifest.get("records", [])
        if not any(
            row["model"] == company._meta.label_lower
            and str(row["pk"]) == str(company.pk)
            for row in rows
        ):
            continue
        removed = {
            (model._meta.label_lower, str(row[0]))
            for model, items in records.items()
            for row in items
        }
        removed.add((company._meta.label_lower, str(company.pk)))
        remaining = [
            row for row in rows if (row["model"], str(row["pk"])) not in removed
        ]
        if not any(row["model"] == company._meta.label_lower for row in remaining):
            seed.delete()
            continue
        names = {name for _, name in files}
        seed.manifest["records"] = remaining
        seed.manifest["files"] = [
            item for item in seed.manifest.get("files", []) if item["name"] not in names
        ]
        seed.save(update_fields=["manifest"])


def validate_private_file(storage, name):
    """Valida una ruta privada de forma compatible con Windows y Linux."""
    storage_root = Path(storage.location)
    target = Path(storage.path(name))

    relative = target.relative_to(storage_root)
    root = storage_root.resolve()

    current = root

    for part in relative.parts:
        current = current / part

        if current.is_symlink() or current.is_junction():
            raise ValueError("No se permiten enlaces simbólicos ni junctions")

    resolved = target.resolve()

    if resolved == root or not resolved.is_relative_to(root) or resolved.is_dir():
        raise ValueError("Ruta de archivo no válida")

    return resolved


def remove_files(files, failures, company_id):
    # Los archivos solo se tocan tras confirmar la transacción.
    for (_, name), storage in files.items():
        try:
            if isinstance(storage, CompanyDocumentStorage) and not storage.exists(name):
                if not name.startswith(
                    (
                        f"companies/{company_id}/",
                        "businesses/movements/",
                    )
                ):
                    raise ValueError("Ruta histórica no reconocida")

                storage = default_storage

            validate_private_file(storage, name)

            storage.delete(name)

        except Exception:
            logger.exception(
                "No se pudo retirar el archivo privado %s",
                name,
            )
            failures.append(name)


def delete_company(company, user, data):
    """Se ejecuta con la empresa bloqueada dentro de transaction.atomic."""
    if company.is_active:
        raise DeletionConflict("Desactive la empresa antes de eliminarla.")
    if (
        not isinstance(data, dict)
        or not company.name
        or data.get("name") != company.name
    ):
        raise ValidationError(
            {
                "detail": "El nombre no coincide exactamente con la razón social registrada."
            }
        )
    if data.get("confirmation") != "ELIMINAR":
        raise ValidationError(
            {"detail": "Escriba ELIMINAR para confirmar la operación."}
        )
    summary, records, files = build_plan(company, user, lock=True)
    if data.get("token") != summary["token"]:
        raise DeletionConflict()

    remove_demo_snapshots(company, records, files)
    for model, rows in records.items():
        if not rows:
            continue
        ids = [row[0] for row in rows]
        # Si Django intenta borrar una fila adicional en cascada, se revierte todo.
        count, _ = model.objects.filter(pk__in=ids).delete()
        if count != len(ids):
            raise DeletionConflict(
                "Hay vínculos externos o registros nuevos. No se eliminó la empresa."
            )
    company_id = company.pk
    count, _ = company.delete()
    if count != 1:
        raise DeletionConflict()
    failures = []
    transaction.on_commit(lambda: remove_files(files, failures, company_id))
    return failures
