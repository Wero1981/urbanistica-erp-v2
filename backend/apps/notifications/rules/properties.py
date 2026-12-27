from apps.properties.models import Asset, Property, Vehicle


def evaluate(company, emit):
    active = {"asset__company": company, "asset__status": Asset.Status.ACTIVE}
    properties = Property.objects.filter(**active).select_related("asset").prefetch_related("documents", "payments")
    for item in properties:
        label = item.asset.code
        documents = list(item.documents.all())
        slots = {doc.slot for doc in documents if doc.file}
        receipts = {doc.payment_id for doc in documents if doc.file and doc.payment_id}
        missing = sum(payment.pk not in receipts for payment in item.payments.all())
        if missing:
            emit("PROPERTY_PAYMENT_RECEIPT", item, f"{label} · {missing} sin comprobante")
        if "deed_file" not in slots:
            emit("PROPERTY_NO_DEED", item, label)
        if "cadastral_file" not in slots:
            emit("PROPERTY_NO_CADASTRAL", item, label)
        if not item.cadastral_key.strip():
            emit("PROPERTY_NO_KEY", item, label)
        if item.initial_value is None:
            emit("PROPERTY_NO_VALUE", item, label)

    for vehicle in Vehicle.objects.filter(**active).select_related("asset"):
        if not vehicle.plates.strip():
            emit("VEHICLE_NO_PLATES", vehicle, vehicle.asset.code)
        if not vehicle.vin.strip():
            emit("VEHICLE_NO_VIN", vehicle, vehicle.asset.code)
        if vehicle.initial_value is None:
            emit("VEHICLE_NO_VALUE", vehicle, vehicle.asset.code)
