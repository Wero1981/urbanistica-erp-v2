"""Vistas del dashboard ejecutivo."""

from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import ModulePermission
from apps.companies.services.company_context import get_active_company

from .serializers import DashboardPeriodSerializer
from .services.executive_summary import get_executive_summary


class DashboardSummaryView(APIView):
    """Consulta los indicadores de la empresa activa."""

    permission_classes = [ModulePermission]
    permission_module = "reportes"

    def get(self, request):
        company = get_active_company(request)

        serializer = DashboardPeriodSerializer(data=request.query_params)

        serializer.is_valid(raise_exception=True)

        start_date = serializer.validated_data["start_date"]
        end_date = serializer.validated_data["end_date"]

        summary = get_executive_summary(
            company=company,
            start_date=start_date,
            end_date=end_date,
        )

        return Response(summary)
