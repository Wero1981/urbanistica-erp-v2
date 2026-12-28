"""Registro de eventos y cambios confirmados del ERP."""

from ipaddress import ip_address

from django.core.serializers.json import DjangoJSONEncoder

from ..models import AuditLog


# Solo se admiten campos escalares revisados para cada modelo.
_AUDITED_FIELDS = {
    "system_settings.installation": ("name",),
    "accounts.user": ("username", "role_id", "is_active"),
    "accounts.rolemodulepermission": ("role_id", "module", "level"),
    "companies.company": ("name", "trade_name", "prefix", "company_type", "tax_regime",
                          "incorporation_date", "economic_activity", "is_active"),
    "companies.companyaddress": ("address_type", "municipality", "state", "country", "is_primary", "is_active"),
    "companies.companycontact": ("department", "position", "is_primary", "is_active"),
    "companies.person": ("person_type", "is_active"),
    "companies.companypartner": ("person_id", "ownership_percentage", "contribution_amount",
                                 "start_date", "end_date", "is_active"),
    "companies.companyrepresentative": ("person_id", "position", "start_date", "end_date", "is_active"),
    "companies.companybankaccount": ("currency", "is_active"),
    "companies.companydocument": ("document_type", "valid_from", "valid_until", "is_active"),
    "properties.asset": ("code", "name", "category", "status"),
    "properties.propertytype": ("name", "code", "prefix", "is_active"),
    "properties.property": ("asset_id", "property_type_id", "land_area", "construction_area",
                            "levels", "state", "municipality", "initial_value", "acquisition_date"),
    "properties.vehicle": ("asset_id", "vehicle_type", "brand", "model", "year", "color",
                           "initial_value", "registration_state", "acquisition_date"),
    "properties.assetoperation": ("asset_id", "kind", "date", "amount"),
    "properties.propertypayment": ("property_id", "method", "date", "amount"),
    "properties.vehiclepayment": ("vehicle_id", "method", "date", "amount"),
    "properties.propertydocument": ("property_id", "slot", "size"),
    "businesses.business": ("name", "business_type_id"),
    "businesses.participation": ("business_id", "partner_id", "percentage", "start_date", "end_date"),
    "businesses.distribution": ("business_id", "period_start", "period_end", "total"),
    "businesses.payment": ("allocation_id", "date", "amount"),
    "businesses.financialcategory": ("kind", "name", "is_active"),
    "businesses.financialperiodclose": ("business_id", "period_start", "period_end"),
    "businesses.financialmovement": ("business_id", "status", "amount", "date", "category_id",
                                     "payment_method", "recurring", "property_id"),
}


def audit_snapshot(instance):
    """Captura los valores permitidos antes de modificar una instancia."""
    if instance._meta.label_lower in ("notifications.notificationrule", "notifications.notificationrulecompany"):
        from apps.notifications.models import NotificationRuleCompany
        result = {key: getattr(instance, key) for key in NotificationRuleCompany.OVERRIDES}
        if instance._meta.model_name == "notificationrule":
            result["recipient_roles"] = sorted(instance.recipient_roles.values_list("code", flat=True))
        return result
    fields = _AUDITED_FIELDS.get(instance._meta.label_lower, ())
    encoder = DjangoJSONEncoder()
    result = {}
    for field in fields:
        value = getattr(instance, field)
        if value is None or isinstance(value, (str, int, float, bool)):
            result[field] = value
        else:
            # Django convierte fechas y decimales a texto sin perder precisión monetaria.
            result[field] = encoder.default(value)
    return result


def _changes(instance, before):
    if instance is None:
        raise ValueError("Para comparar cambios se requiere la instancia modificada.")
    after = audit_snapshot(instance)
    if instance._meta.label_lower == "businesses.business" and "properties" in before:
        after["properties"] = sorted(instance.properties.values_list("pk", flat=True))
    # Nunca copiar claves adicionales del diccionario de origen.
    changed = [key for key in after if key in before and before[key] != after[key]]
    return ({key: before[key] for key in changed}, {key: after[key] for key in changed})


def _connection(request):
    meta = getattr(request, "META", {})
    try:
        address = str(ip_address(meta.get("REMOTE_ADDR", "")))
    except ValueError:
        address = None
    # Evitar guardar cabeceras libres que podrían contener información sensible.
    agent = meta.get("HTTP_USER_AGENT", "")
    browsers = (("Edg/", "Edge"), ("OPR/", "Opera"), ("Firefox/", "Firefox"),
                ("Chrome/", "Chrome"), ("Safari/", "Safari"))
    browser = next((name for marker, name in browsers if marker in agent), "")
    return address, browser


def record_event(*, module, action, request=None, user=None, company=None,
                 instance=None, before=None, success=None, description=None):
    """Guarda el evento dentro de la transacción del llamador.

    Para modificaciones, pasar el resultado de audit_snapshot previo al cambio.
    Para eliminaciones, registrar antes de delete() dentro de transaction.atomic().
    """
    module = AuditLog.Module(module)
    action = AuditLog.Action(action)
    failed = action in (AuditLog.Action.LOGIN_FAILED, AuditLog.Action.ACCESS_DENIED)
    if success is None:
        success = not failed
    if not isinstance(success, bool) or (failed and success):
        raise ValueError("El resultado no corresponde a la acción.")

    if user is None:
        user = getattr(request, "user", None)
    if not getattr(user, "is_authenticated", False):
        user = None
    if company is None:
        company = getattr(request, "active_company", None)

    old_values, new_values = {}, {}
    if success and before is not None:
        old_values, new_values = _changes(instance, before)
    elif success and instance is not None and action in (AuditLog.Action.CREATE, AuditLog.Action.UPLOAD):
        new_values = audit_snapshot(instance)
    address, browser = _connection(request)
    event = AuditLog(
        module=module, action=action, success=success,
        user_id=user.pk if user else None,
        username=user.get_username() if user else "",
        company_id=company.pk if company else None,
        company_name=company.name if company else "",
        model_name=instance._meta.label_lower if instance is not None else "",
        object_id=str(instance.pk) if instance is not None and instance.pk is not None else "",
        description=description or action.label,
        old_values=old_values, new_values=new_values,
        ip_address=address, user_agent=browser,
    )
    event.full_clean()
    event.save(force_insert=True)
    return event
