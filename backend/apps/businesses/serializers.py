from pathlib import Path
from decimal import Decimal
from rest_framework import serializers
from apps.companies.models import CompanyPartner
from apps.companies.services.documents import validate_document
from apps.properties.models import Property
from apps.properties.services.company_context import get_active_company
from .models import Business, Participation, Distribution, Allocation, Payment


class BusinessSerializer(serializers.ModelSerializer):
    properties = serializers.PrimaryKeyRelatedField(queryset=Property.objects.none(), many=True, required=False)
    company_name = serializers.CharField(source="company.name", read_only=True)

    class Meta:
        model = Business
        fields = ("id", "company", "company_name", "name", "activity", "properties")
        read_only_fields = ("company",)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        company = get_active_company(self.context["request"])
        self.fields["properties"].child_relation.queryset = Property.objects.filter(asset__company=company, asset__status="active", asset__category="property")

    def validate(self, attrs):
        if "company" in self.initial_data and str(self.initial_data["company"]) != str(get_active_company(self.context["request"]).pk):
            raise serializers.ValidationError({"company": "La empresa debe coincidir con X-Company-ID."})
        return attrs


class ParticipationSerializer(serializers.ModelSerializer):
    partner = serializers.PrimaryKeyRelatedField(queryset=CompanyPartner.objects.none())
    partner_name = serializers.CharField(source="partner.person", read_only=True)
    agreement = serializers.FileField(write_only=True, required=False)
    agreement_name = serializers.SerializerMethodField()
    percentage = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=Decimal(".01"), max_value=Decimal("100"))

    def get_agreement_name(self, obj):
        return Path(obj.agreement.name).name if obj.agreement else ""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["partner"].queryset = CompanyPartner.objects.filter(company=get_active_company(self.context["request"]), is_active=True)

    def validate_agreement(self, value):
        validate_document(value)
        return value

    class Meta:
        model = Participation
        fields = ("id", "partner", "partner_name", "percentage", "start_date", "end_date", "agreement", "agreement_name")


class CloseParticipationSerializer(serializers.Serializer):
    end_date = serializers.DateField()

    def validate(self, attrs):
        if set(self.initial_data) != {"end_date"}:
            raise serializers.ValidationError("Para conservar el historial solo se permite cerrar la vigencia; registre un nuevo porcentaje después.")
        return attrs


class DistributionInputSerializer(serializers.Serializer):
    period_start = serializers.DateField()
    period_end = serializers.DateField()
    total = serializers.DecimalField(max_digits=16, decimal_places=2, min_value=Decimal(".01"))
    request_id = serializers.UUIDField(required=False)
    preview_token = serializers.CharField(required=False)


class PaymentSerializer(serializers.ModelSerializer):
    amount = serializers.DecimalField(max_digits=16, decimal_places=2, min_value=Decimal(".01"))
    receipt = serializers.FileField(write_only=True, required=False)
    receipt_name = serializers.SerializerMethodField()

    def get_receipt_name(self, obj):
        return Path(obj.receipt.name).name if obj.receipt else ""

    def validate_receipt(self, value):
        validate_document(value)
        return value

    class Meta:
        model = Payment
        fields = ("id", "date", "amount", "reference", "receipt", "receipt_name", "request_id")
        extra_kwargs = {"request_id": {"required": True}}
        validators = []


class AllocationSerializer(serializers.ModelSerializer):
    payments = PaymentSerializer(many=True, read_only=True)
    paid = serializers.SerializerMethodField()
    balance = serializers.SerializerMethodField()

    def get_paid(self, obj):
        return str(sum((p.amount for p in obj.payments.all()), Decimal("0.00")))

    def get_balance(self, obj):
        return str(obj.amount - Decimal(self.get_paid(obj)))

    class Meta:
        model = Allocation
        fields = ("id", "partner", "partner_name", "percentage", "amount", "paid", "balance", "payments")


class DistributionSerializer(serializers.ModelSerializer):
    allocations = AllocationSerializer(many=True, read_only=True)

    class Meta:
        model = Distribution
        fields = ("id", "period_start", "period_end", "total", "allocations", "created_at")
