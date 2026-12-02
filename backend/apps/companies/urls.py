from rest_framework.routers import DefaultRouter

from .views import (
    CompanyAddressViewSet,
    CompanyBankAccountViewSet,
    CompanyPartnerViewSet,
    CompanyRepresentativeViewSet,
    CompanyViewSet,
    CompanyDocumentViewSet,
)

router = DefaultRouter()

router.register(
    "companies",
    CompanyViewSet,
    basename="company",
)

router.register(
    "company-addresses",
    CompanyAddressViewSet,
    basename="company-address",
)

router.register(
    "company-partners",
    CompanyPartnerViewSet,
    basename="company-partner",
)

router.register(
    "company-representatives",
    CompanyRepresentativeViewSet,
    basename="company-representative",
)

# M01-007: Cuentas bancarias empresariales.
router.register(
    "company-bank-accounts",
    CompanyBankAccountViewSet,
    basename="company-bank-account",
)

router.register("company-documents", CompanyDocumentViewSet, basename="company-document")

urlpatterns = router.urls
