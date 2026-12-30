from rest_framework.routers import SimpleRouter

from .views import BusinessTypeCatalog, FinancialCategoryCatalog, PropertyTypeCatalog

router = SimpleRouter()
router.register("property-types", PropertyTypeCatalog, basename="catalog-property-type")
router.register("business-types", BusinessTypeCatalog, basename="catalog-business-type")
router.register("financial-categories", FinancialCategoryCatalog, basename="catalog-financial-category")
urlpatterns = router.urls
