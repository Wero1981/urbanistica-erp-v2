"""Vistas y operaciones del módulo de Negocios."""

from decimal import Decimal

from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db.models import Sum, Case, When, DecimalField, F

from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from apps.properties.permissions import PropertyPermission
from apps.companies.services.company_context import get_active_company
from ..models import Allocation, Business, Distribution, Payment, FinancialCategory, FinancialMovement, FinancialPeriodClose
from ..serializers import (
    BusinessSerializer,
    ParticipationSerializer,
    CloseParticipationSerializer,
    DistributionInputSerializer,
    DistributionSerializer,
    PaymentSerializer,
    ParticipationSummarySerializer,
    FinancialCategorySerializer, FinancialMovementSerializer, FinancialPeriodCloseSerializer,
)
from ..services import (
    validate_participation,
    preview_distribution,
    create_allocations,
    get_participation_summary,
)
from .documents import private_download


class BusinessViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    GenericViewSet,
):
    permission_classes = (PropertyPermission,)
    serializer_class = BusinessSerializer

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

    def perform_create(self, serializer):
        business = serializer.save(company=get_active_company(self.request))
        if not FinancialCategory.objects.filter(company=business.company).exists():
            FinancialCategory.objects.bulk_create([
                FinancialCategory(company=business.company, name="Ingresos operativos", kind=FinancialCategory.Kind.INCOME),
                FinancialCategory(company=business.company, name="Gastos operativos", kind=FinancialCategory.Kind.EXPENSE),
            ])

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        Business.objects.select_for_update().get(pk=self.get_object().pk)
        return super().update(request, *args, **kwargs)

    def locked_business(self):
        return Business.objects.select_for_update().get(pk=self.get_object().pk)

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
        data = serializer.validated_data
        if not data.get("request_id") or not data.get("preview_token"):
            raise ValidationError(
                "Obtenga la vista previa antes de confirmar el reparto."
            )
        with transaction.atomic():
            business = self.locked_business()
            existing = business.distributions.filter(
                request_id=data["request_id"]
            ).first()
            if existing:
                if any(
                    getattr(existing, k) != data[k]
                    for k in ("period_start", "period_end", "total")
                ):
                    raise ValidationError(
                        "La referencia de solicitud ya corresponde a otro reparto."
                    )
                return Response(DistributionSerializer(existing).data)
            preview = preview_distribution(business, data)
            if not preview["valid"]:
                raise ValidationError(
                    "Los porcentajes vigentes al cierre deben sumar 100 %."
                )
            if data["preview_token"] != preview["preview_token"]:
                raise ValidationError(
                    "La participación cambió. Actualice la vista previa antes de confirmar."
                )
            record = Distribution.objects.create(
                business=business,
                **{
                    k: data[k]
                    for k in ("period_start", "period_end", "total", "request_id")
                },
            )
            create_allocations(record, preview["rows"])
        return Response(
            DistributionSerializer(record).data, status=status.HTTP_201_CREATED
        )

    @action(
        detail=True,
        methods=["post"],
        url_path=r"allocations/(?P<allocation_id>\d+)/payments",
    )
    def payments(self, request, pk=None, allocation_id=None):

        serializer = PaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            business = self.locked_business()

            allocation = get_object_or_404(
                Allocation.objects.filter(distribution__business=business),
                pk=allocation_id,
            )
            existing = allocation.payments.filter(
                request_id=serializer.validated_data["request_id"]
            ).first()
            if existing:
                if any(
                    getattr(existing, k) != serializer.validated_data.get(k, "")
                    for k in ("date", "amount", "reference")
                ):
                    raise ValidationError(
                        "La referencia de solicitud ya corresponde a otro pago."
                    )
                return Response(PaymentSerializer(existing).data)
            paid = sum((p.amount for p in allocation.payments.all()), Decimal("0"))
            if serializer.validated_data["amount"] > allocation.amount - paid:
                raise ValidationError(
                    {
                        "amount": "El importe excede el saldo pendiente del socio en este reparto."
                    }
                )
            if serializer.validated_data["date"] < allocation.distribution.period_end:
                raise ValidationError(
                    {"date": "El pago no puede ser anterior al cierre del periodo."}
                )
            serializer.save(allocation=allocation)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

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
        result = []
        for business in self.get_queryset():
            current = (
                business.participations.filter(
                    partner_id=partner_id, start_date__lte=today
                )
                .filter(Q(end_date__isnull=True) | Q(end_date__gte=today))
                .first()
            )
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

    @action(detail=True, methods=["get", "post"], url_path="movements")
    def movements(self, request, pk=None):
        business = self.get_object()
        if request.method == "GET":
            rows = business.movements.select_related("category", "property").all()
            if request.query_params.get("from"):
                rows = rows.filter(date__gte=request.query_params["from"])
            if request.query_params.get("to"):
                rows = rows.filter(date__lte=request.query_params["to"])
            return Response(FinancialMovementSerializer(rows, many=True).data)
        serializer = FinancialMovementSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        category = serializer.validated_data["category"]
        if category.company_id != business.company_id:
            raise ValidationError({"category": "La categoría no pertenece a la empresa activa."})
        property_item = serializer.validated_data.get("property")
        if property_item and (property_item.asset.company_id != business.company_id or not business.properties.filter(pk=property_item.pk).exists()):
            raise ValidationError({"property": "El inmueble debe pertenecer al negocio."})
        if FinancialPeriodClose.objects.filter(business=business, period_start__lte=serializer.validated_data["date"], period_end__gte=serializer.validated_data["date"]).exists():
            raise ValidationError({"date": "El periodo ya está cerrado."})
        return Response(FinancialMovementSerializer(serializer.save(business=business)).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get", "post"], url_path="financial-categories")
    def financial_categories(self, request, pk=None):
        business = self.get_object()
        if request.method == "GET":
            rows = FinancialCategory.objects.filter(company=business.company, is_active=True)
            return Response(FinancialCategorySerializer(rows, many=True).data)
        serializer = FinancialCategorySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(FinancialCategorySerializer(serializer.save(company=business.company)).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"], url_path="financial-summary")
    def financial_summary(self, request, pk=None):
        rows = self.get_object().movements.filter(status=FinancialMovement.Status.POSTED)
        income = sum((item.amount for item in rows.filter(category__kind=FinancialCategory.Kind.INCOME)), Decimal("0"))
        expenses = sum((item.amount for item in rows.filter(category__kind=FinancialCategory.Kind.EXPENSE)), Decimal("0"))
        return Response({"income": income, "expenses": expenses, "net": income - expenses})

    @action(detail=True, methods=["post"], url_path=r"movements/(?P<movement_id>\d+)/cancel")
    def cancel_movement(self, request, pk=None, movement_id=None):
        business = self.get_object()
        with transaction.atomic():
            movement = get_object_or_404(FinancialMovement.objects.select_for_update(), pk=movement_id, business=business)
            if FinancialPeriodClose.objects.filter(business=business, period_start__lte=movement.date, period_end__gte=movement.date).exists():
                raise ValidationError("No se puede cancelar un movimiento de un periodo cerrado.")
            movement.status = FinancialMovement.Status.CANCELLED
            movement.cancelled_at = timezone.now()
            movement.save(update_fields=("status", "cancelled_at"))
        return Response(FinancialMovementSerializer(movement).data)

    @action(detail=True, methods=["get", "post"], url_path="period-closes")
    def period_closes(self, request, pk=None):
        business = self.get_object()
        if request.method == "GET":
            return Response(FinancialPeriodCloseSerializer(business.period_closes.all(), many=True).data)
        serializer = FinancialPeriodCloseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data["period_end"] < serializer.validated_data["period_start"]:
            raise ValidationError({"period_end": "El cierre no puede ser anterior al inicio."})
        return Response(FinancialPeriodCloseSerializer(serializer.save(business=business, closed_by=request.user)).data, status=status.HTTP_201_CREATED)
