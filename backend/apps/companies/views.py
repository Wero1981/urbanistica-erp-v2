from rest_framework.viewsets import ModelViewSet
from rest_framework.exceptions import ValidationError

from apps.properties.services.company_context import get_active_company

from .models import (
    Company,
    CompanyAddress,
    CompanyBankAccount,
    CompanyPartner,
    CompanyRepresentative,
)

from .permissions import CompanyPermission

from .serializers import (
    CompanyAddressSerializer,
    CompanyBankAccountSerializer,
    CompanyPartnerSerializer,
    CompanyRepresentativeSerializer,
    CompanySerializer,
)


class CompanyViewSet(ModelViewSet):
    queryset = Company.objects.filter(is_active=True).order_by("name", "id")
    serializer_class = CompanySerializer
    permission_classes = (CompanyPermission,)

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=("is_active", "updated_at"))


class CompanyRelationViewSet(ModelViewSet):
    """Base de relaciones empresariales con filtro y baja lógica."""

    permission_classes = (CompanyPermission,)

    def get_queryset(self):
        queryset = super().get_queryset().filter(is_active=True)
        company_id = self.request.query_params.get("company")
        if company_id:
            queryset = queryset.filter(company_id=company_id)
        return queryset

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=("is_active", "updated_at"))


class CompanyAddressViewSet(CompanyRelationViewSet):
    """CRUD de domicilios empresariales."""

    queryset = CompanyAddress.objects.select_related("company").all()
    serializer_class = CompanyAddressSerializer


class CompanyPartnerViewSet(CompanyRelationViewSet):
    """CRUD de socios empresariales."""

    queryset = CompanyPartner.objects.select_related("company", "person").all()
    serializer_class = CompanyPartnerSerializer


class CompanyRepresentativeViewSet(CompanyRelationViewSet):
    """CRUD de representantes legales."""

    queryset = CompanyRepresentative.objects.select_related("company", "person").all()
    serializer_class = CompanyRepresentativeSerializer

class CompanyBankAccountViewSet(CompanyRelationViewSet):
    """CRUD de cuentas bancarias de la empresa activa."""

    queryset = CompanyBankAccount.objects.select_related("company").all()

    serializer_class = CompanyBankAccountSerializer

    def get_queryset(self):
        """Limita las consultas a la empresa activa."""

        company = get_active_company(self.request)

        return super().get_queryset().filter(
            company_id=company.pk,
        )

    def perform_create(self, serializer):
        """Registra una cuenta únicamente en la empresa activa."""

        company = get_active_company(self.request)

        self.validate_company(serializer, company)

        serializer.save(company=company)

    def perform_update(self, serializer):
        """Actualiza una cuenta perteneciente a la empresa activa."""

        company = get_active_company(self.request)

        self.validate_company(serializer, company)

        serializer.save(company=company)

    def validate_company(self, serializer, company):
        """Comprueba que la empresa enviada coincida con la activa."""

        submitted_company = serializer.validated_data.get("company")

        if (
            submitted_company is not None
            and submitted_company.pk != company.pk
        ):
            raise ValidationError({
                "company": (
                    "La empresa indicada no coincide "
                    "con la empresa activa."
                )
            })
