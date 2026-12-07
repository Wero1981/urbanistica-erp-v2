"""Rutas del módulo de Negocios."""

from rest_framework.routers import DefaultRouter

from .views import BusinessViewSet, BusinessTypeViewSet


router = DefaultRouter()

router.register(
    "businesses",
    BusinessViewSet,
    basename="business",
)

router.register(
    "business-types",
    BusinessTypeViewSet,
    basename="business-type",
)

urlpatterns = router.urls
