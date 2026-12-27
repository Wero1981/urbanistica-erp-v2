"""Vistas y operaciones del módulo de Negocios."""

from decimal import Decimal

from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone

from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from apps.audit.services.changes import AuditedWriteMixin
from apps.properties.permissions import PropertyPermission
from apps.accounts.permissions import module_levels
from apps.companies.services.company_context import get_active_company
from ..models import Business, Payment
from ..serializers import (
    BusinessSerializer,
    ParticipationSerializer,
    CloseParticipationSerializer,
    DistributionInputSerializer,
    DistributionSerializer,
    PaymentSerializer,
    ParticipationSummarySerializer,
    FinancialCategorySerializer,
    FinancialMovementSerializer,
    FinancialPeriodCloseSerializer,
    FinancialRangeSerializer,
)
from ..services import (
    validate_participation,
    preview_distribution,
    get_participation_summary,
)
from ..services.distribution import confirm_distribution, register_payment
from ..services.financial_movement import (
    cancel_movement,
    register_movement,
    save_category,
    seed_categories,
)
from ..services.financial_period import close_period, lock_business
from ..services.financial_summary import financial_summary, movement_rows
from .documents import private_download


class BusinessViewSet(
    AuditedWriteMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    GenericViewSet,
):
    permission_classes = (PropertyPermission,)
    serializer_class = BusinessSerializer

    @property
    def permission_module(self):
        if self.action in {
            "preview", "distributions", "payments", "receipt",
            "finance_index", "movements", "financial_categories", "update_financial_category",
            "financial_summary", "cancel_movement", "movement_receipt", "period_closes",
        }:
            return "finanzas"
        return "negocios"

    @action(detail=False, methods=["get"], url_path="finance-index")
    def finance_index(self, request):
        businesses = Business.objects.filter(company=get_active_company(request)).order_by("name", "pk")
        return Response([{"id": row.pk, "name": row.name, "properties": [p.pk for p in row.properties.all()]}
                         for row in businesses.prefetch_related("properties")])

    def get_queryset(self):
        qs = (
            Business.objects.filter(company=get_active_company(self.request))
            .select_related("company", "business_type")
            .prefetch_related("properties")
        )
        property_id = self.request.query_params.get("property")
        partner_id = self.request.query_params.get("partner")
        for key, value in (("property", property_id), ("partner", partner_id)):
            if value is not None and (not value.isascii() or not value.isdigit()):
                raise ValidationError({key: "Identificador inválido."})
        if property_id:
            qs = qs.filter(properties__id=property_id)
        if partner_id:
            qs = qs.filter(participations__partner_id=partner_id)
        return qs.distinct()

    @transaction.atomic
    def perform_create(self, serializer):
        company = get_active_company(self.request)
        seed_categories(company)
        serializer.save(company=company)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        self.locked_business()
        return super().update(request, *args, **kwargs)

    def locked_business(self):
        return lock_business(self.get_object())

    @action(
        detail=True,
        methods=["get"],
        url_path="participation-summary",
    )
    def participation_summary(self, request, pk=None):
        """Consultar los porcentajes vigentes de un negocio."""

        serializer = ParticipationSummarySerializer(
            data=request.query_params,
        )

        serializer.is_valid(raise_exception=True)

        business = self.get_object()

        summary = get_participation_summary(
            business=business,
            reference_date=serializer.validated_data.get("date"),
        )

        return Response(summary)

    @action(detail=True, methods=["get", "post"])
    def participations(self, request, pk=None):
        if request.method == "GET":
            rows = self.get_object().participations.select_related("partner__person")
            return Response(
                ParticipationSerializer(
                    rows, many=True, context=self.get_serializer_context()
                ).data
            )
        serializer = ParticipationSerializer(
            data=request.data, context=self.get_serializer_context()
        )
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            business = self.locked_business()
            validate_participation(business, serializer.validated_data)
            serializer.save(business=business)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=["patch"],
        url_path=r"participations/(?P<participation_id>\d+)",
    )
    def close_participation(self, request, pk=None, participation_id=None):
        serializer = CloseParticipationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            business = self.locked_business()
            item = get_object_or_404(business.participations.all(), pk=participation_id)
            validate_participation(business, serializer.validated_data, item)
            item.end_date = serializer.validated_data["end_date"]
            item.save(update_fields=["end_date"])
        return Response(
            ParticipationSerializer(item, context=self.get_serializer_context()).data
        )

    @action(
        detail=True,
        methods=["get"],
        url_path=r"participations/(?P<participation_id>\d+)/agreement",
    )
    def agreement(self, request, pk=None, participation_id=None):
        return private_download(
            get_object_or_404(
                self.get_object().participations.all(), pk=participation_id
            ).agreement
        )

    @action(detail=True, methods=["post"], url_path="preview")
    def preview(self, request, pk=None):
        serializer = DistributionInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            result = preview_distribution(
                self.locked_business(), serializer.validated_data
            )
        return Response(result)

    @action(detail=True, methods=["get", "post"])
    def distributions(self, request, pk=None):
        if request.method == "GET":
            records = self.get_object().distributions.prefetch_related(
                "allocations__payments"
            )
            return Response(DistributionSerializer(records, many=True).data)
        serializer = DistributionInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        record, created = confirm_distribution(self.get_object(), serializer.validated_data)
        return Response(
            DistributionSerializer(record).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(
        detail=True,
        methods=["post"],
        url_path=r"allocations/(?P<allocation_id>\d+)/payments",
    )
    def payments(self, request, pk=None, allocation_id=None):

        serializer = PaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        payment, created = register_payment(
            self.get_object(), allocation_id, serializer.validated_data,
        )
        return Response(
            PaymentSerializer(payment).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(
        detail=True, methods=["get"], url_path=r"payments/(?P<payment_id>\d+)/receipt"
    )
    def receipt(self, request, pk=None, payment_id=None):

        payment = get_object_or_404(
            Payment.objects.filter(
                allocation__distribution__business=self.get_object()
            ),
            pk=payment_id,
        )
        return private_download(payment.receipt)

    @action(detail=False, methods=["get"], url_path="partner-summary")
    def partner_summary(self, request):
        partner_id = request.query_params.get("partner")
        if not partner_id or not partner_id.isascii() or not partner_id.isdigit():
            raise ValidationError({"partner": "Indique el socio."})
        today = timezone.localdate()
        finance = module_levels(request.user.role)["finanzas"] != "none"
        result = []
        for business in self.get_queryset():
            current = (
                business.participations.filter(
                    partner_id=partner_id, start_date__lte=today
                )
                .filter(Q(end_date__isnull=True) | Q(end_date__gte=today))
                .first()
            )
            if not finance:
                result.append({"id": business.pk, "name": business.name,
                               "percentage": str(current.percentage) if current else "0.00"})
                continue
            allocations = [
                a
                for d in business.distributions.prefetch_related(
                    "allocations__payments"
                )
                for a in d.allocations.all()
                if a.partner_id == int(partner_id)
            ]
            amount = sum((a.amount for a in allocations), Decimal("0.00"))
            paid = sum(
                (p.amount for a in allocations for p in a.payments.all()),
                Decimal("0.00"),
            )
            result.append(
                {
                    "id": business.pk,
                    "name": business.name,
                    "percentage": str(current.percentage) if current else "0.00",
                    "amount": str(amount),
                    "paid": str(paid),
                    "balance": str(amount - paid),
                }
            )
        return Response(result)

    @action(detail=True, methods=["get", "post"])
    def movements(self, request, pk=None):
        business = self.get_object()
        if request.method == "GET":
            dates = FinancialRangeSerializer.from_query(request.query_params)
            rows = movement_rows(business, **dates).select_related("category")
            receipt = request.query_params.get("receipt")
            if receipt == "with":
                rows = rows.exclude(receipt="")
            elif receipt == "without":
                rows = rows.filter(receipt="")
            elif receipt:
                raise ValidationError({"receipt": "Seleccione un filtro de comprobantes válido."})
            return Response(FinancialMovementSerializer(rows, many=True).data)
        serializer = FinancialMovementSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        movement = register_movement(business, serializer.validated_data)
        return Response(FinancialMovementSerializer(movement).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get", "post"], url_path="financial-categories")
    def financial_categories(self, request, pk=None):
        company = self.get_object().company
        if request.method == "GET":
            rows = company.financial_categories.order_by("kind", "name")
            if request.query_params.get("include_inactive") != "true":
                rows = rows.filter(is_active=True)
            return Response(FinancialCategorySerializer(rows, many=True).data)
        serializer = FinancialCategorySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        category = save_category(company, serializer.validated_data)
        return Response(FinancialCategorySerializer(category).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["patch"], url_path=r"financial-categories/(?P<category_id>\d+)")
    def update_financial_category(self, request, pk=None, category_id=None):
        serializer = FinancialCategorySerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        category = save_category(self.get_object().company, serializer.validated_data, category_id)
        return Response(FinancialCategorySerializer(category).data)

    @action(detail=True, methods=["get"], url_path="financial-summary")
    def financial_summary(self, request, pk=None):
        dates = FinancialRangeSerializer.from_query(request.query_params)
        return Response(financial_summary(self.get_object(), **dates))

    @action(detail=True, methods=["post"], url_path=r"movements/(?P<movement_id>\d+)/cancel")
    def cancel_movement(self, request, pk=None, movement_id=None):
        movement = cancel_movement(self.get_object(), movement_id)
        return Response(FinancialMovementSerializer(movement).data)

    @action(detail=True, methods=["get"], url_path=r"movements/(?P<movement_id>\d+)/receipt")
    def movement_receipt(self, request, pk=None, movement_id=None):
        movement = get_object_or_404(self.get_object().movements.all(), pk=movement_id)
        return private_download(movement.receipt)

    @action(detail=True, methods=["get", "post"], url_path="period-closes")
    def period_closes(self, request, pk=None):
        business = self.get_object()
        if request.method == "GET":
            rows = business.period_closes.order_by("-period_end", "-id")
            return Response(FinancialPeriodCloseSerializer(rows, many=True).data)
        serializer = FinancialPeriodCloseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        period = close_period(business, request.user, serializer.validated_data)
        return Response(FinancialPeriodCloseSerializer(period).data, status=status.HTTP_201_CREATED)
