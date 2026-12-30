from apps.catalogs.serializers import CatalogSerializer

from ..models import FinancialCategory


class FinancialCategorySerializer(CatalogSerializer):
    class Meta:
        model = FinancialCategory
        fields = ("id", "name", "kind", "is_active")
