from apps.locations.validators import validate_postal_code
from .validators import CaptureNormalizationMixin, IdentityValidationMixin
from rest_framework import serializers
from apps.accounts.models import Role
from apps.accounts.permissions import role_code
from django.db import transaction

from .models import (
    Company,
    CompanyAddress,
    CompanyBankAccount,
    CompanyDocument,
    CompanyPartner,
    CompanyRepresentative,
    Person,
)

from .models.bank_account import validate_card_number

from apps.businesses.services.financial_category import (
    initialize_financial_categories,
)


class CompanySerializer(IdentityValidationMixin, serializers.ModelSerializer):
    identity_type_field = "company_type"

    class Meta:
        model = Company
        fields = (
            "id",
            "name",
            "trade_name",
            "prefix",
            "company_type",
            "rfc",
            "tax_regime",
            "incorporation_date",
            "incorporation_deed",
            "notary_name",
            "notary_number",
            "commercial_registry",
            "economic_activity",
            "website",
            "notes",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def validate_is_active(self, value):
        if not value and role_code(self.context["request"].user) != Role.ADMINISTRADOR:
            raise serializers.ValidationError(
                "Solo el administrador puede dar de baja empresas."
            )
        return value

    @transaction.atomic
    def create(self, validated_data):
        """Crea la empresa con sus categorías financieras iniciales."""

        company = super().create(validated_data)

        initialize_financial_categories(company)

        return company


class CompanyAddressSerializer(serializers.ModelSerializer):
    validate_postal_code = staticmethod(validate_postal_code)

    """Serializa domicilios asociados a una empresa activa."""

    company = serializers.PrimaryKeyRelatedField(
        queryset=Company.objects.filter(is_active=True),
    )

    class Meta:
        model = CompanyAddress
        fields = (
            "id",
            "company",
            "address_type",
            "street",
            "exterior_number",
            "interior_number",
            "neighborhood",
            "postal_code",
            "municipality",
            "state",
            "country",
            "references",
            "is_primary",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "is_active", "created_at", "updated_at")


class PersonSerializer(IdentityValidationMixin, serializers.ModelSerializer):
    """Representa los datos personales compartidos por relaciones empresariales."""

    class Meta:
        model = Person
        fields = (
            "id",
            "person_type",
            "first_name",
            "last_name",
            "business_name",
            "rfc",
            "curp",
            "email",
            "phone",
            "nationality",
            "notes",
        )
        read_only_fields = ("id",)

    def validate(self, attrs):
        attrs = super().validate(attrs)
        person_type = attrs.get(
            "person_type", getattr(self.instance, "person_type", "fisica")
        )
        first_name = attrs.get("first_name", getattr(self.instance, "first_name", ""))
        last_name = attrs.get("last_name", getattr(self.instance, "last_name", ""))
        business_name = attrs.get(
            "business_name", getattr(self.instance, "business_name", "")
        )
        validates_identity = self.instance is not None or not self.root.partial
        if (
            validates_identity
            and person_type == Person.PersonType.MORAL
            and not business_name.strip()
        ):
            raise serializers.ValidationError(
                {"business_name": "La razón social es obligatoria."}
            )
        if (
            validates_identity
            and person_type == Person.PersonType.FISICA
            and not (first_name.strip() and last_name.strip())
        ):
            raise serializers.ValidationError(
                {"first_name": "El nombre y apellidos son obligatorios."}
            )
        return attrs


class PersonRelationSerializer(serializers.ModelSerializer):
    """Base para crear y actualizar relaciones con una persona anidada."""

    person = PersonSerializer()
    company = serializers.PrimaryKeyRelatedField(
        queryset=Company.objects.filter(is_active=True),
    )

    def validate(self, attrs):
        start = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start and end and end < start:
            raise serializers.ValidationError(
                {"end_date": "La fecha de término no puede ser anterior al inicio."}
            )
        contribution = attrs.get("contribution_amount")
        if contribution is not None and contribution < 0:
            raise serializers.ValidationError(
                {"contribution_amount": "La aportación no puede ser negativa."}
            )
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        person_data = validated_data.pop("person")
        person = Person.objects.create(**person_data)
        return self.Meta.model.objects.create(person=person, **validated_data)

    @transaction.atomic
    def update(self, instance, validated_data):
        person_data = validated_data.pop("person", None)
        if person_data is not None:
            # Una persona histórica puede estar compartida entre varias empresas.
            shared = any(
                model.objects.filter(person=instance.person)
                .exclude(company=instance.company)
                .exists()
                for model in (CompanyPartner, CompanyRepresentative)
            )
            if shared:
                original_id = instance.person_id
                person = instance.person
                person.pk = None
                person.save()
                # Conservar ambos roles juntos al aislar una persona histórica.
                for model in (CompanyPartner, CompanyRepresentative):
                    for relation in model.objects.select_for_update().filter(
                        company=instance.company, person_id=original_id, is_active=True
                    ):
                        relation.person = person
                        relation.save(update_fields=("person",))
                instance.person = person
            serializer = PersonSerializer(
                instance.person,
                data=person_data,
                partial=self.partial,
            )
            serializer.is_valid(raise_exception=True)
            serializer.save()
        return super().update(instance, validated_data)


class CompanyPartnerSerializer(PersonRelationSerializer):
    """Serializa socios y su participación empresarial."""

    class Meta:
        model = CompanyPartner
        fields = (
            "id",
            "company",
            "person",
            "ownership_percentage",
            "contribution_amount",
            "start_date",
            "end_date",
            "notes",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "is_active", "created_at", "updated_at")


class CompanyRepresentativeSerializer(PersonRelationSerializer):
    """Admite una persona nueva o la identidad de un socio activo de la empresa."""

    person = PersonSerializer(required=False)
    person_id = serializers.IntegerField(
        write_only=True, required=False, min_value=1, max_value=2**63 - 1
    )

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if self.instance is not None:
            if "person_id" in attrs:
                raise serializers.ValidationError(
                    {"person_id": "No se puede sustituir la persona asignada."}
                )
        elif ("person" in attrs) == ("person_id" in attrs):
            raise serializers.ValidationError(
                {"person": "Indique una persona nueva o el identificador de un socio."}
            )
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        person_id = validated_data.pop("person_id", None)
        if person_id is None:
            return super().create(validated_data)
        company = validated_data["company"]
        partner = (
            CompanyPartner.objects.select_for_update()
            .filter(
                company=company,
                person_id=person_id,
                is_active=True,
                person__is_active=True,
            )
            .first()
        )
        if partner is None:
            raise serializers.ValidationError(
                {"person_id": "Seleccione un socio activo de esta empresa."}
            )
        if CompanyRepresentative.objects.filter(
            company=company, person_id=person_id, is_active=True
        ).exists():
            raise serializers.ValidationError(
                {"person_id": "El socio ya es representante legal."}
            )
        return CompanyRepresentative.objects.create(
            person_id=person_id, **validated_data
        )

    class Meta:
        model = CompanyRepresentative
        fields = (
            "id",
            "company",
            "person",
            "person_id",
            "position",
            "powers_description",
            "power_deed_number",
            "start_date",
            "end_date",
            "notes",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "is_active", "created_at", "updated_at")


class CompanyBankAccountSerializer(CaptureNormalizationMixin, serializers.ModelSerializer):
    """Serializa las cuentas bancarias asociadas a una empresa activa."""

    company = serializers.PrimaryKeyRelatedField(
        queryset=Company.objects.filter(is_active=True),
    )

    uppercase_fields = ("currency",)
    digit_fields = ("account_number", "clabe", "card_number")

    # Número completo de tarjeta utilizado únicamente para validación.
    card_number = serializers.CharField(
        max_length=19,
        required=False,
        allow_blank=True,
        write_only=True,
        validators=[validate_card_number],
    )

    class Meta:
        model = CompanyBankAccount

        fields = (
            "id",
            "company",
            "bank_name",
            "account_holder",
            "account_number",
            "clabe",
            "card_number",
            "card_last_four",
            "currency",
            "alias",
            "notes",
            "is_active",
            "created_at",
            "updated_at",
        )

        read_only_fields = (
            "id",
            "card_last_four",
            "is_active",
            "created_at",
            "updated_at",
        )

        # La validación de duplicados se realiza después
        # de normalizar los campos.
        validators = []

    def validate_bank_name(self, value):
        """Normaliza el nombre de la institución bancaria."""

        return " ".join(value.split()).upper()

    def validate_account_holder(self, value):
        """Normaliza el nombre del titular."""

        return " ".join(value.split()).upper()

    def validate_currency(self, value):
        """Normaliza el código de moneda."""

        return value.strip().upper()

    def validate(self, attrs):
        """Valida la empresa y evita cuentas bancarias duplicadas."""

        instance = self.instance

        company = attrs.get(
            "company",
            getattr(instance, "company", None),
        )

        bank_name = attrs.get(
            "bank_name",
            getattr(instance, "bank_name", ""),
        )

        account_number = attrs.get(
            "account_number",
            getattr(instance, "account_number", ""),
        )

        # Verificar que la empresa se encuentre activa.
        if company is None or not company.is_active:
            raise serializers.ValidationError(
                {"company": "La empresa debe encontrarse activa."}
            )

        # Impedir que una cuenta sea transferida a otra empresa.
        if instance is not None and company.pk != instance.company_id:
            raise serializers.ValidationError(
                {"company": "No se puede cambiar la empresa de una cuenta bancaria."}
            )

        # Buscar cuentas bancarias duplicadas.
        queryset = CompanyBankAccount.objects.filter(
            company=company,
            bank_name__iexact=bank_name,
            account_number=account_number,
        )

        # Excluir el registro actual durante una actualización.
        if instance is not None:
            queryset = queryset.exclude(pk=instance.pk)

        if queryset.exists():
            raise serializers.ValidationError(
                {
                    "account_number": (
                        "Esta cuenta bancaria ya se encuentra registrada en la empresa."
                    )
                }
            )

        # Extraer el número completo de tarjeta sin persistirlo.
        card_number = attrs.pop("card_number", None)

        if card_number is not None:
            attrs["card_last_four"] = card_number[-4:] if card_number else ""

        return attrs


class CompanyDocumentSerializer(serializers.ModelSerializer):
    """Los archivos no exponen rutas públicas ni aceptan vigencias manuales."""

    file = serializers.FileField(write_only=True)
    filename = serializers.SerializerMethodField()

    def get_filename(self, instance):
        from pathlib import Path

        return Path(instance.file.name).name

    class Meta:
        model = CompanyDocument
        fields = (
            "id",
            "company",
            "representative",
            "partner",
            "document_type",
            "title",
            "file",
            "filename",
            "description",
            "valid_from",
            "valid_until",
            "uploaded_at",
        )
        read_only_fields = ("id", "valid_from", "valid_until", "uploaded_at")

    def validate(self, attrs):
        from .services.documents import validate_document
        from apps.companies.services.company_context import get_active_company

        company = get_active_company(self.context["request"])
        if attrs["company"].pk != company.pk:
            raise serializers.ValidationError(
                {"company": "La empresa no coincide con la activa."}
            )
        representative = attrs.get("representative")
        if representative and (
            representative.company_id != company.pk or not representative.is_active
        ):
            raise serializers.ValidationError(
                {"representative": "El representante no pertenece a la empresa activa."}
            )
        partner = attrs.get("partner")
        if partner and (partner.company_id != company.pk or not partner.is_active):
            raise serializers.ValidationError(
                {"partner": "El socio no pertenece a la empresa activa."}
            )
        if partner and representative:
            raise serializers.ValidationError(
                "El documento debe pertenecer a un socio o a un representante."
            )
        forbidden = {
            "password",
            "key",
            "private_key",
            "passphrase",
        } & self.initial_data.keys()
        if forbidden:
            raise serializers.ValidationError(
                "No se aceptan claves privadas ni contraseñas."
            )
        attrs.update(
            validate_document(
                attrs["file"], attrs["document_type"] in ("fiel", "sello")
            )
        )
        return attrs
