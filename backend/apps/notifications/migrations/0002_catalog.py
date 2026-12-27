from django.db import migrations


RULES = [
    ("COMPANY_NO_ADDRESS", "companies", "Falta el domicilio principal"),
    ("COMPANY_NO_BANK", "companies", "Sin cuenta bancaria activa"),
    ("COMPANY_NO_REPRESENTATIVE", "representatives", "Sin representante legal vigente"),
    ("PARTNER_PERCENTAGE", "partners", "Participaciones distintas del 100 %"),
    ("PARTNER_EXPIRING", "partners", "Fin de participación de socio"),
    ("REPRESENTATIVE_EXPIRING", "representatives", "Vencimiento de representación legal"),
    ("FIEL_EXPIRING", "documents", "Vencimiento de FIEL"),
    ("SEAL_EXPIRING", "documents", "Vencimiento de sello fiscal"),
    ("PROPERTY_NO_DEED", "properties", "Falta la escritura"),
    ("PROPERTY_NO_CADASTRAL", "properties", "Falta el documento catastral"),
    ("PROPERTY_NO_KEY", "properties", "Falta la clave catastral"),
    ("PROPERTY_NO_VALUE", "properties", "Inmueble sin valor inicial"),
    ("PROPERTY_PAYMENT_RECEIPT", "properties", "Pagos sin comprobante"),
    ("VEHICLE_NO_VIN", "vehicles", "Vehículo sin NIV"),
    ("VEHICLE_NO_PLATES", "vehicles", "Vehículo sin placas"),
    ("VEHICLE_NO_VALUE", "vehicles", "Vehículo sin valor inicial"),
    ("SECURITY_LOGIN_FAILED", "security", "Intentos fallidos de acceso"),
    ("SECURITY_ACCESS_DENIED", "security", "Accesos sin autorización"),
    ("SECURITY_LOGOUT", "security", "Cierre preventivo de sesión"),
    ("SECURITY_PERMISSION", "security", "Cambio de permisos"),
]


def seed(apps, schema_editor):
    rules = apps.get_model("notifications", "NotificationRule").objects.using(schema_editor.connection.alias)
    for code, module, name in RULES:
        params = {}
        if code.endswith("_EXPIRING"):
            params.update(info_days=60, warning_days=30, critical_days=7, frequency="daily")
        if module == "security":
            params.update(is_protected=True, priority="critical")
        if code in ("SECURITY_LOGIN_FAILED", "SECURITY_ACCESS_DENIED"):
            params["threshold"] = 5 if code == "SECURITY_LOGIN_FAILED" else 3
        rules.get_or_create(code=code, defaults=dict(module=module, name=name, **params))


class Migration(migrations.Migration):
    dependencies = [("notifications", "0001_initial")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
