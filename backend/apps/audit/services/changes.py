"""Contexto de escritura limitado a las vistas de la API que se auditan."""

from contextvars import ContextVar

from django.db import transaction

from ..models import AuditLog
from .audit import audit_snapshot, record_event


_current_view = ContextVar("audit_view", default=None)
Action = AuditLog.Action
Module = AuditLog.Module


class AuditedWriteMixin:
    def dispatch(self, request, *args, **kwargs):
        if request.method not in ("POST", "PUT", "PATCH", "DELETE"):
            return super().dispatch(request, *args, **kwargs)
        # El borrado definitivo tiene su propia transacción y verifica la limpieza
        # de archivos después del commit. Solo se registra la empresa principal.
        if getattr(self, "action_map", {}).get(request.method.lower()) == "permanent_delete":
            return super().dispatch(request, *args, **kwargs)
        token = _current_view.set(self)
        try:
            with transaction.atomic():
                response = super().dispatch(request, *args, **kwargs)
                if response.status_code >= 400:
                    transaction.set_rollback(True)
                return response
        finally:
            _current_view.reset(token)


def current_request():
    view = _current_view.get()
    return view.request if view is not None else None


def module_for(instance):
    label = instance._meta.label_lower
    if label.startswith("accounts."):
        return Module.ADMINISTRATION
    if label.startswith("companies."):
        return Module.COMPANIES
    if label.startswith("businesses."):
        if label in ("businesses.business", "businesses.businesstype", "businesses.participation"):
            return Module.BUSINESSES
        return Module.FINANCE
    if label in ("properties.vehicle", "properties.vehiclepayment"):
        return Module.VEHICLES
    if label == "properties.assetoperation":
        instance = instance.asset
    if instance._meta.label_lower == "properties.asset" and instance.category == "vehicle":
        return Module.VEHICLES
    return Module.PROPERTIES


def write_change(instance, action, *, before=None, fields=()):
    request = current_request()
    if request is None:
        return
    label = instance._meta.label_lower
    company = instance if label == "companies.company" else None
    if label == "businesses.financialcategory" and not getattr(request, "active_company", None):
        # Las categorías predeterminadas forman parte de la creación de la empresa.
        return
    description = action.label
    if label == "accounts.rolemodulepermission":
        description += f" · {instance.role.code} · {instance.module}"
    if fields:
        description += " · " + ", ".join(sorted(fields))
    record_event(
        request=request, instance=instance, company=company, module=module_for(instance),
        action=action, before=before, description=description,
    )


def record_saved(instance, created, previous, update_fields):
    label = instance._meta.label_lower
    if created:
        if label == "accounts.rolemodulepermission":
            # El primer guardado de la matriz también materializa permisos predeterminados.
            from apps.accounts.permissions import default_module_level
            default = default_module_level(instance.role)
            if instance.level != default:
                write_change(instance, Action.PERMISSION_CHANGE, before={"level": default}, fields=["level"])
        else:
            action = Action.UPLOAD if label.endswith("document") else Action.CREATE
            write_change(instance, action)
        return
    if previous is None:
        return

    # Para valores privados se conserva únicamente el nombre del campo.
    fields = set()
    for field in instance._meta.concrete_fields:
        if field.primary_key or getattr(field, "auto_now", False):
            continue
        if update_fields is not None and not {field.name, field.attname}.intersection(update_fields):
            continue
        if getattr(previous, field.attname) != getattr(instance, field.attname):
            fields.add(field.attname)
    if not fields:
        return
    if label == "accounts.user" and "password" in fields:
        write_change(instance, Action.PASSWORD_CHANGE)
        fields.remove("password")
    if not fields:
        return
    action = Action.UPDATE
    if "is_active" in fields:
        action = Action.ACTIVATE if instance.is_active else Action.DEACTIVATE
    elif label == "properties.asset" and "status" in fields and instance.status == "inactive":
        action = Action.DEACTIVATE
    elif label == "accounts.rolemodulepermission" or "role_id" in fields:
        action = Action.PERMISSION_CHANGE
    elif label.endswith("document") and "file" in fields:
        action = Action.UPLOAD
    before = {key: value for key, value in audit_snapshot(previous).items() if key in fields}
    write_change(instance, action, before=before, fields=fields)
