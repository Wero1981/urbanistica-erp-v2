"""Serialización de participaciones históricas de socios."""

from pathlib import Path
from decimal import Decimal

from rest_framework import serializers

from apps.companies.models import CompanyPartner
from apps.companies.services.documents import validate_document
from apps.companies.services.company_context import get_active_company

from ..models import Participation


class ParticipationSerializer(serializers.ModelSerializer):

    partner = serializers.PrimaryKeyRelatedField(
        queryset=CompanyPartner.objects.none(),
    )

    partner_name = serializers.CharField(
        source="partner.person",
        read_only=True,
    )

    agreement = serializers.FileField(
        write_only=True,
        required=False,
    )

    agreement_name = serializers.SerializerMethodField()

    percentage = serializers.DecimalField(
        max_digits=5,
        decimal_places=2,
        min_value=Decimal(".01"),
        max_value=Decimal("100"),
    )

    def get_agreement_name(self, obj):
        return Path(obj.agreement.name).name if obj.agreement else ""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        self.fields["partner"].queryset = CompanyPartner.objects.filter(
            company=get_active_company(self.context["request"]),
            is_active=True,
        )

    def validate_agreement(self, value):
        validate_document(value)
        return value

    class Meta:
        model = Participation

        fields = (
            "id",
            "partner",
            "partner_name",
            "percentage",
            "start_date",
            "end_date",
            "agreement",
            "agreement_name",
        )


class CloseParticipationSerializer(serializers.Serializer):

    end_date = serializers.DateField()

    def validate(self, attrs):
        if set(self.initial_data) != {"end_date"}:
            raise serializers.ValidationError(
                "Para conservar el historial solo se permite cerrar "
                "la vigencia; registre un nuevo porcentaje después."
            )

        return attrs
