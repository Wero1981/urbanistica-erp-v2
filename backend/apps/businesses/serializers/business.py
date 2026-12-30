"""Serialización de información general de negocios."""

from rest_framework import serializers
from apps.catalogs.serializers import ActiveCatalogReference

from apps.properties.models import Property
from apps.companies.services.company_context import get_active_company

from ..models import Business, BusinessType


class BusinessSerializer(serializers.ModelSerializer):
    business_type = ActiveCatalogReference(
        queryset=BusinessType.objects.all(),
        required=True,
    )

    business_type_name = serializers.CharField(
        source="business_type.name",
        read_only=True,
    )

    properties = serializers.PrimaryKeyRelatedField(
        queryset=Property.objects.none(),
        many=True,
        required=False,
    )

    company_name = serializers.CharField(
        source="company.name",
        read_only=True,
    )

    class Meta:
        model = Business

        fields = (
            "id",
            "company",
            "company_name",
            "name",
            "business_type",
            "business_type_name",
            "properties",
        )

        read_only_fields = ("company",)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        company = get_active_company(self.context["request"])

        # Limitar los inmuebles a la empresa activa.
        self.fields["properties"].child_relation.queryset = Property.objects.filter(
            asset__company=company,
            asset__status="active",
            asset__category="property",
        )

    def validate(self, attrs):
        company = get_active_company(self.context["request"])

        # Impedir la asignación de otra empresa.
        if "company" in self.initial_data and str(self.initial_data["company"]) != str(
            company.pk
        ):
            raise serializers.ValidationError(
                {"company": "La empresa debe coincidir con X-Company-ID."}
            )

        return attrs
