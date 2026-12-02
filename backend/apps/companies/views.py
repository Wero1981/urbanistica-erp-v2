from pathlib import Path

from django.http import FileResponse
from rest_framework.decorators import action
from rest_framework.viewsets import ModelViewSet
from rest_framework.exceptions import NotFound, ValidationError

from apps.properties.services.company_context import get_active_company

from .models import (
    Company,
    CompanyAddress,
    CompanyBankAccount,
    CompanyDocument,
    CompanyPartner,
    CompanyRepresentative,
)

from .permissions import CompanyPermission

from .serializers import (
    CompanyAddressSerializer,
    CompanyBankAccountSerializer,
    CompanyDocumentSerializer,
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
        queryset = super().get_queryset().filter(is_active=True, company=get_active_company(self.request))
        company_id = self.request.query_params.get("company")
        if company_id:
            queryset = queryset.filter(company_id=company_id)
        return queryset

    def perform_create(self, serializer):
        """Registra un registro únicamente en la empresa activa."""

        company = get_active_company(self.request)

        self.validate_company(serializer, company)

        serializer.save(company=company)

    def perform_update(self, serializer):
        """Actualiza un registro perteneciente a la empresa activa."""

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



class CompanyDocumentViewSet(CompanyRelationViewSet):
    """Carga, consulta, descarga privada y baja lógica de documentos."""
    queryset = CompanyDocument.objects.select_related("company", "representative").all()
    serializer_class = CompanyDocumentSerializer
    http_method_names = ["get", "post", "delete", "head", "options"]

    def perform_create(self, serializer):
        company = get_active_company(self.request)
        self.validate_company(serializer, company)
        serializer.save(company=company, uploaded_by=self.request.user)


    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=("is_active",))

    @action(detail=True, methods=["get"])
    def download(self, request, pk=None):
        document = self.get_object()
        try:
            stream = document.file.open("rb")
        except FileNotFoundError as exc:
            raise NotFound("El archivo no está disponible en el almacenamiento.") from exc
        response = FileResponse(stream, as_attachment=True, filename=Path(document.file.name).name)
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response
