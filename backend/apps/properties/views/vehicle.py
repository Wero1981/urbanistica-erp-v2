from django.db import transaction
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet
from apps.companies.services.company_context import get_active_company
from ..models import Asset, AssetOperation, Vehicle
from ..permissions import PropertyPermission
from ..serializers import AssetOperationSerializer, VehicleSerializer


class VehicleViewSet(ModelViewSet):
    serializer_class = VehicleSerializer
    permission_classes = (PropertyPermission,)

    def get_queryset(self):
        return Vehicle.objects.select_related("asset").prefetch_related("asset__operations").filter(
            asset__company=get_active_company(self.request), asset__category=Asset.Category.VEHICLE,
        ).order_by("asset__code", "id")

    def perform_destroy(self, instance):
        instance.asset.status = Asset.Status.INACTIVE
        instance.asset.save(update_fields=("status", "updated_at"))

    @transaction.atomic
    def perform_create(self, serializer):
        company = get_active_company(self.request)
        prefix = f"{company.prefix or 'EMP'}-VEH-"
        number = 1
        while Asset.objects.filter(company=company, code=f"{prefix}{number:04d}").exists():
            number += 1
        data = serializer.validated_data.pop("asset", {}) or {}
        asset = Asset.objects.create(company=company, code=f"{prefix}{number:04d}", category=Asset.Category.VEHICLE, name=data.get("name") or f"{serializer.validated_data.get('brand', '')} {serializer.validated_data.get('model', '')}".strip())
        serializer.save(asset=asset)

    @action(detail=True, methods=["get", "post"])
    def operations(self, request, pk=None):
        vehicle = self.get_object()
        if request.method == "GET":
            return Response(AssetOperationSerializer(vehicle.asset.operations.all(), many=True).data)
        serializer = AssetOperationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            asset = Asset.objects.select_for_update().get(pk=vehicle.asset_id)
            operation = serializer.save(asset=asset)
            asset.status = Asset.Status.SOLD if operation.kind == AssetOperation.Kind.SALE else Asset.Status.ACTIVE
            asset.save(update_fields=("status", "updated_at"))
        return Response(AssetOperationSerializer(operation).data, status=status.HTTP_201_CREATED)
