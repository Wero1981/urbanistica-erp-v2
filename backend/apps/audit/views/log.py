from datetime import datetime, time

from django.utils import timezone
from django.utils.cache import patch_cache_control
from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination

from apps.accounts.permissions import IsGlobalAdministrator
from ..models import AuditLog
from ..serializers.log import AuditFiltersSerializer, AuditLogSerializer


class AuditPagination(PageNumberPagination):
    page_size = 20

    def get_paginated_response(self, data):
        response = super().get_paginated_response(data)
        response.data.update(
            pages=self.page.paginator.num_pages,
            modules=dict(AuditLog.Module.choices),
            actions=dict(AuditLog.Action.choices),
        )
        patch_cache_control(response, private=True, no_store=True)
        return response


class AuditLogListView(ListAPIView):
    permission_classes = (IsGlobalAdministrator,)
    serializer_class = AuditLogSerializer
    pagination_class = AuditPagination

    def get_queryset(self):
        filters = AuditFiltersSerializer(data=self.request.query_params.dict())
        filters.is_valid(raise_exception=True)
        values = filters.validated_data
        query = {key: values[key] for key in ("module", "action", "success") if key in values}
        if "username" in values:
            query["username__icontains"] = values["username"]
        if "company" in values:
            query["company_name__icontains"] = values["company"]
        # Comparar instantes para conservar el índice y cubrir todo el día local.
        if "start" in values:
            query["created_at__gte"] = timezone.make_aware(datetime.combine(values["start"], time.min))
        if "end" in values:
            query["created_at__lte"] = timezone.make_aware(datetime.combine(values["end"], time.max))
        return AuditLog.objects.filter(**query)
