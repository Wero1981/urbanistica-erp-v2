from pathlib import Path

from django.db import IntegrityError, transaction
from django.http import FileResponse
from rest_framework import status
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.viewsets import ModelViewSet
from rest_framework.exceptions import NotFound, ValidationError

from apps.audit.models import AuditLog
from apps.audit.services import record_event
from apps.audit.services.changes import AuditedWriteMixin
from apps.accounts.permissions import HasGlobalRole, IsGlobalAdministrator, module_levels
from apps.companies.services.company_context import get_active_company
from apps.companies.services.company_deletion import build_plan, delete_company, DeletionConflict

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


class CompanyViewSet(AuditedWriteMixin, ModelViewSet):
    queryset = Company.objects.order_by("name", "id")
    serializer_class = CompanySerializer
    permission_classes = (CompanyPermission,)

    def includes_inactive(self):
        return self.action == "list" and self.request.query_params.get("include_inactive") == "true"

    def get_permissions(self):
        if self.includes_inactive():
            return [IsGlobalAdministrator()]
        if self.action in ("list", "retrieve"):
            return [HasGlobalRole()]
        return super().get_permissions()

    def get_serializer(self, *args, **kwargs):
        serializer = super().get_serializer(*args, **kwargs)
        if self.action in ("list", "retrieve") and module_levels(self.request.user.role)["datos"] == "none":
            # La selección de empresa solo necesita su identidad.
            item = getattr(serializer, "child", serializer)
            for field in set(item.fields) - {"id", "name", "trade_name", "is_active"}:
                item.fields.pop(field)
        return serializer

    def get_queryset(self):
        companies = super().get_queryset()
        if self.includes_inactive() or self.action == "deletion_preview":
            return companies
        if self.action in ("reactivate", "permanent_delete"):
            return companies.select_for_update()
        if self.action in ("update", "partial_update", "destroy"):
            companies = companies.select_for_update()
        return companies.filter(is_active=True)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        return super().update(request, *args, **kwargs)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        return super().destroy(request, *args, **kwargs)

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=("is_active", "updated_at"))

    @action(detail=True, methods=["post"], permission_classes=[IsGlobalAdministrator])
    @transaction.atomic
    def reactivate(self, request, pk=None):
        company = self.get_object()
        if company.is_active:
            return Response({"detail": "La empresa ya está activa."}, status=status.HTTP_409_CONFLICT)
        company.is_active = True
        company.save(update_fields=("is_active", "updated_at"))
        return Response(self.get_serializer(company).data)

    @action(detail=True, methods=["get"], url_path="deletion-preview", permission_classes=[IsGlobalAdministrator])
    def deletion_preview(self, request, pk=None):
        summary, _, _ = build_plan(self.get_object(), request.user)
        return Response(summary, headers={"Cache-Control": "no-store"})

    @action(detail=True, methods=["post"], url_path="permanent-delete", permission_classes=[IsGlobalAdministrator])
    def permanent_delete(self, request, pk=None):
        try:
            with transaction.atomic():
                company = self.get_object()
                record_event(request=request, company=company, instance=company,
                             module=AuditLog.Module.COMPANIES, action=AuditLog.Action.DELETE)
                failures = delete_company(company, request.user, request.data)
        except IntegrityError as exc:
            raise DeletionConflict("Hay registros vinculados a otros datos. No se eliminó la empresa.") from exc
        if failures:
            return Response({"warning": f"Empresa eliminada. Quedaron {len(failures)} archivos pendientes de limpieza."})
        return Response(status=status.HTTP_204_NO_CONTENT)


class CompanyRelationViewSet(AuditedWriteMixin, ModelViewSet):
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
