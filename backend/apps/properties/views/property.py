"""CRUD transaccional de inmuebles y descarga privada por empresa."""
import json

from django.db import IntegrityError, transaction
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from ..models import Asset, Property
from ..permissions import PropertyPermission
from ..serializers import PropertySerializer, AssetOperationSerializer
from ..models import AssetOperation
from apps.audit.services.changes import AuditedWriteMixin
from apps.companies.services.company_context import get_active_company
from ..services.documents import (
    delete_property_file, save_property_documents, validate_property_document_changes,
)


class PropertyViewSet(AuditedWriteMixin, ModelViewSet):
    serializer_class = PropertySerializer
    permission_classes = (PropertyPermission,)

    def get_queryset(self):
        company = get_active_company(self.request)
        statuses = (Asset.Status.ACTIVE,)
        if self.request.query_params.get("status") in ("all", "history"):
            statuses = (Asset.Status.ACTIVE, Asset.Status.INACTIVE, Asset.Status.SOLD)
        return Property.objects.select_related("asset", "property_type").prefetch_related(
            "payments", "documents",
        ).filter(
            asset__company=company,
            asset__category=Asset.Category.PROPERTY,
            asset__status__in=statuses,
        ).order_by("asset__code", "id")

    def create(self, request, *args, **kwargs):
        return self.save_record(request, creating=True)

    def update(self, request, *args, **kwargs):
        return self.save_record(request, partial=kwargs.pop("partial", False))

    def save_record(self, request, creating=False, partial=False):
        """Acepta JSON o multipart con payload JSON y archivos referenciados por slot.

        La transacción incluye campos, pagos y metadatos. Los archivos nuevos se
        limpian al fallar; los reemplazados se borran únicamente tras el commit.
        """
        data = request.data
        if request.content_type.startswith("multipart/"):
            try:
                data = json.loads(data.get("payload", ""))
            except (ValueError, TypeError) as exc:
                raise ValidationError({"payload": "El contenido JSON no es válido."}) from exc
        if not isinstance(data, dict):
            raise ValidationError({"payload": "Debe enviar un objeto JSON."})
        data = dict(data)
        document_changes = data.pop("document_changes", [])
        created_files = []
        try:
            with transaction.atomic():
                instance = None if creating else self.get_object()
                if instance is not None:
                    # Serializa ediciones del mismo inmueble antes de leer sus pagos.
                    instance = Property.objects.select_for_update().get(pk=instance.pk)
                serializer = self.get_serializer(instance, data=data, partial=partial)
                serializer.is_valid(raise_exception=True)
                payments = serializer.validated_data.get("payments")
                payment_ids = (
                    {str(payment["id"]) for payment in payments} if payments is not None
                    else {str(pk) for pk in instance.payments.values_list("pk", flat=True)} if instance else set()
                )
                changes = validate_property_document_changes(document_changes, request.FILES, payment_ids)
                saved = serializer.save(company=get_active_company(request)) if creating else serializer.save()
                save_property_documents(saved, changes, created_files)
                result = self.get_serializer(saved).data
        except Exception as exc:
            for storage, name in created_files:
                delete_property_file(storage, name)
            if isinstance(exc, IntegrityError):
                raise ValidationError({"detail": "No se pudo guardar por un conflicto de datos. Recargue el inmueble e intente nuevamente."}) from exc
            raise
        return Response(result, status=status.HTTP_201_CREATED if creating else status.HTTP_200_OK)

    @action(detail=True, methods=["get"], url_path=r"documents/(?P<document_id>\d+)/download")
    def download_document(self, request, pk=None, document_id=None):
        document = get_object_or_404(self.get_object().documents, pk=document_id)
        try:
            file = document.file.open("rb")
        except FileNotFoundError as exc:
            raise NotFound("El archivo no está disponible en el almacenamiento.") from exc
        response = FileResponse(file, as_attachment=True, filename=document.name, content_type="application/octet-stream")
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response

    def perform_destroy(self, instance):
        """La baja lógica conserva información y documentos del inmueble."""
        instance.asset.status = Asset.Status.INACTIVE
        instance.asset.save(update_fields=("status", "updated_at"))

    @action(detail=True, methods=["get", "post"])
    def operations(self, request, pk=None):
        instance = self.get_object()
        if request.method == "GET":
            return Response(AssetOperationSerializer(instance.asset.operations.all(), many=True).data)
        serializer = AssetOperationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            asset = Asset.objects.select_for_update().get(pk=instance.asset_id)
            operation = serializer.save(asset=asset)
            asset.status = Asset.Status.SOLD if operation.kind == AssetOperation.Kind.SALE else Asset.Status.ACTIVE
            asset.save(update_fields=("status", "updated_at"))
        return Response(AssetOperationSerializer(operation).data, status=status.HTTP_201_CREATED)
