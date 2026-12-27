import re
from apps.audit.models import AuditLog
from apps.audit.services.changes import write_change
from apps.companies.validators import CaptureNormalizationMixin
from rest_framework import serializers
from ..models import Asset, Vehicle, VehiclePayment
from .vehicle_payment import VehiclePaymentSerializer


class VehicleAssetSerializer(serializers.ModelSerializer):
    class Meta:
        model = Asset
        fields = ("id", "code", "name", "category", "status", "created_at", "updated_at")
        read_only_fields = fields


class VehicleSerializer(CaptureNormalizationMixin, serializers.ModelSerializer):
    uppercase_fields = ("vin", "plates")

    def validate_vin(self, value):
        if value and not re.fullmatch(r"[A-HJ-NPR-Z0-9]{17}", value):
            raise serializers.ValidationError("El NIV debe contener 17 caracteres sin I, O ni Q.")
        return value

    asset = VehicleAssetSerializer(required=False)
    operations = serializers.SerializerMethodField()
    payments = VehiclePaymentSerializer(many=True, required=False)

    class Meta:
        model = Vehicle
        fields = ("id", "asset", "vehicle_type", "brand", "model", "year", "vin", "plates", "color", "acquisition_date", "seller", "initial_value", "registration_state", "notes", "payments", "operations")
        read_only_fields = ("id", "operations")
        # El servidor asigna un bien nuevo; OneToOne ya impide repetirlo.
        # El validador compuesto exigiría un asset controlado por el cliente.
        validators = []

    def get_operations(self, obj):
        return [{"id": item.id, "kind": item.kind, "date": item.date, "amount": item.amount, "counterparty": item.counterparty, "reference": item.reference, "description": item.description} for item in obj.asset.operations.all()]

    def _create_payments(self, instance, payments):
        # bulk_create no emite post_save.
        rows = VehiclePayment.objects.bulk_create([
            VehiclePayment(vehicle=instance, **payment) for payment in payments
        ])
        for row in rows:
            write_change(row, AuditLog.Action.CREATE)

    def create(self, validated_data):
        payments = validated_data.pop("payments", [])
        instance = super().create(validated_data)
        self._create_payments(instance, payments)
        return instance

    def update(self, instance, validated_data):
        payments = validated_data.pop("payments", None)
        instance = super().update(instance, validated_data)
        if payments is not None:
            instance.payments.all().delete()
            self._create_payments(instance, payments)
        return instance

    def validate(self, attrs):
        asset = self.initial_data.get("asset", {}) if isinstance(self.initial_data.get("asset", {}), dict) else {}
        if any(field in asset for field in ("code", "category", "status", "company")):
            raise serializers.ValidationError({"asset": "Los datos patrimoniales son controlados por el servidor."})
        if self.instance and self.instance.asset.category != Asset.Category.VEHICLE:
            raise serializers.ValidationError({"asset": "El bien debe ser un vehículo."})
        return attrs
