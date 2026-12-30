from apps.locations.validators import validate_postal_code
"""Serializadores de bienes patrimoniales e inmuebles."""
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers
from apps.catalogs.serializers import ActiveCatalogReference

from apps.companies.models import Company

from ..models import Asset, Property, PropertyType, PropertyPayment
from .property_payment import PropertyPaymentSerializer
from .property_document import PropertyDocumentSerializer
from ..services.documents import schedule_property_file_deletion
from ..services.property_identifier import generate_property_identifier


class AssetSerializer(serializers.ModelSerializer):
    """Representa el bien patrimonial asociado a un inmueble."""

    class Meta:
        model = Asset
        fields = (
            "id", "code", "name", "category", "status", "description",
            "created_at", "updated_at",
        )
        read_only_fields = (
            "id", "code", "category", "status", "created_at", "updated_at",
        )


class PropertySerializer(serializers.ModelSerializer):
    """Crea y actualiza un inmueble junto con su bien patrimonial."""

    validate_postal_code = staticmethod(validate_postal_code)

    def validate_land_area(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError("La superficie no puede ser negativa.")
        return value

    validate_construction_area = validate_land_area

    def validate_levels(self, value):
        if value is not None and not 0 <= value <= 32767:
            raise serializers.ValidationError("Los niveles deben estar entre 0 y 32767.")
        return value

    asset = AssetSerializer()
    payments = PropertyPaymentSerializer(many=True, required=False)
    documents = PropertyDocumentSerializer(many=True, read_only=True)
    property_type_name = serializers.CharField(source="property_type.name", read_only=True)
    property_type = ActiveCatalogReference(
        queryset=PropertyType.objects.all(),
    )

    class Meta:
        model = Property
        fields = (
            "id", "asset", "property_type", "property_type_name", "postal_code", "state",
            "municipality", "neighborhood", "street", "exterior_number",
            "interior_number", "land_area", "construction_area", "levels",
            "physical_details", "cadastral_key", "acquisition_date", "seller",
            "initial_value", "deed_number", "public_registry", "notary_number",
            "notary_name", "payments", "documents",
        )
        read_only_fields = ("id",)

    def validate_payments(self, payments):
        ids = [payment["id"] for payment in payments]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError("No repita identificadores de pagos.")
        existing = PropertyPayment.objects.filter(pk__in=ids)
        if self.instance is not None:
            existing = existing.exclude(property=self.instance)
        if existing.exists():
            raise serializers.ValidationError("Uno de los pagos no pertenece a este inmueble.")
        return payments

    def save_payments(self, instance, payments):
        if payments is None:
            return
        removed = instance.payments.exclude(pk__in=[payment["id"] for payment in payments])
        for document in instance.documents.filter(payment__in=removed):
            schedule_property_file_deletion(document)
        removed.delete()
        for payment in payments:
            data = dict(payment)
            payment_id = data.pop("id")
            PropertyPayment.objects.update_or_create(property=instance, id=payment_id, defaults=data)

    def validate(self, attrs):
        """Impide asociar un inmueble a un bien de otra categoría."""

        initial = getattr(self, "initial_data", {})
        asset_input = initial.get("asset", {})
        if "company" in initial or "company" in asset_input:
            raise serializers.ValidationError(
                {"company": "La empresa se obtiene exclusivamente de X-Company-ID."}
            )
        if self.instance is None:
            forbidden = sorted({"code", "category", "status"} & set(asset_input))
            if forbidden:
                raise serializers.ValidationError({
                    "asset": {
                        field: "Este campo es generado y controlado por el servidor."
                        for field in forbidden
                    }
                })
        asset = getattr(self.instance, "asset", None)
        if asset is not None and asset.category != Asset.Category.PROPERTY:
            raise serializers.ValidationError(
                {"asset": "El bien patrimonial debe tener categoría property."}
            )

        # Proteger la relación entre el tipo y el identificador.
        if self.instance is not None:
            property_type = attrs.get("property_type")

            if (
                property_type is not None
                and property_type.pk != self.instance.property_type_id
            ):
                raise serializers.ValidationError(
                    {
                        "property_type": (
                            "No se puede modificar el tipo de un "
                            "inmueble registrado."
                        )
                    }
                )

        return attrs


    @transaction.atomic
    def create(self, validated_data):
        """Registra Asset y Property en una sola transacción."""

        payments = validated_data.pop("payments", [])
        company = validated_data.pop("company")
        asset_data = validated_data.pop("asset")
        property_type = validated_data["property_type"]

        # Bloquear la empresa durante el registro patrimonial.
        try:
            locked_company = (
                Company.objects
                .select_for_update()
                .get(
                    pk=company.pk,
                    is_active=True,
                )
            )
        except Company.DoesNotExist as exc:
            raise serializers.ValidationError(
                {"company": "La empresa no se encuentra activa."}
            ) from exc

        # Generar el identificador mediante el servicio.
        try:
            identifier = generate_property_identifier(
                company=locked_company,
                property_type=property_type,
            )
        except DjangoValidationError as exc:
            raise serializers.ValidationError(
                {"identifier": exc.messages}
            ) from exc

        # Registrar el bien patrimonial.
        asset = Asset.objects.create(
            company=locked_company,
            code=identifier,
            category=Asset.Category.PROPERTY,
            **asset_data,
        )

        # Registrar la información específica del inmueble.
        instance = Property.objects.create(asset=asset, **validated_data)
        self.save_payments(instance, payments)
        return instance

    @transaction.atomic
    def update(self, instance, validated_data):
        """Actualiza conjuntamente los datos patrimoniales y del inmueble."""

        payments = validated_data.pop("payments", None)
        asset_data = validated_data.pop("asset", None)
        if instance.asset.category != Asset.Category.PROPERTY:
            raise serializers.ValidationError(
                {"asset": "El bien patrimonial debe tener categoría property."}
            )
        if asset_data is not None:
            for field, value in asset_data.items():
                setattr(instance.asset, field, value)
            instance.asset.save(update_fields=(*asset_data.keys(), "updated_at"))
        instance = super().update(instance, validated_data)
        self.save_payments(instance, payments)
        return instance
