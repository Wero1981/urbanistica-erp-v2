from calendar import monthrange
from datetime import date
from uuid import uuid4

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from apps.accounts.permissions import IsGlobalAdministrator
from apps.audit.services import record_event
from apps.companies.services.company_context import get_active_company
from ..models import Notification, NotificationRule
from ..serializers.manual import ManualSerializer
from .notification import InboxView


class ManualView(InboxView):
    permission_classes = [IsGlobalAdministrator]

    @transaction.atomic
    def post(self, request):
        company = get_active_company(request)
        serializer = ManualSerializer(data=request.data, context={"company": company})
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        roles = values.pop("recipient_roles")
        module = values.pop("module")
        # Reutilizar una configuración por módulo y conjunto de destinatarios.
        codes = "_".join(sorted(role.code for role in roles))
        rule, created = NotificationRule.objects.get_or_create(
            code=f"MANUAL_{module}_{codes}", defaults={"name": "Recordatorio manual", "module": module},
        )
        if created:
            rule.recipient_roles.set(roles)
        item = Notification.objects.create(company=company, rule=rule, event_key=f"{uuid4().hex}:{values['due_date'].day}", manual=True, **values)
        record_event(request=request, module="administration", action="create", instance=item,
                     description="Alta de alerta manual")
        return Response({"id": item.pk, "available_on": item.available_on}, status=201)


def next_due(item, original_day):
    # Conservar el día original al pasar por febrero o meses más cortos.
    step = 1 if item.repeat == "monthly" else 12
    month = item.due_date.year * 12 + item.due_date.month - 1
    while True:
        month += step
        year, index = divmod(month, 12)
        if year > 9999:
            raise ValidationError("La siguiente fecha está fuera del intervalo admitido.")
        due = date(year, index + 1, min(original_day, monthrange(year, index + 1)[1]))
        if due > timezone.localdate():
            return due


class ResolveView(InboxView):
    permission_classes = [IsGlobalAdministrator]

    @transaction.atomic
    def post(self, request, pk):
        company = get_active_company(request)
        item = get_object_or_404(Notification.objects.select_for_update(), pk=pk, company=company,
                                 manual=True, resolved_at=None)
        # La clave activa identifica la serie y conserva su día de origen.
        series, _, day = item.event_key.partition(":")
        original_day = int(day) if day else item.due_date.day
        item.resolved_at = timezone.now()
        item.event_key = None
        item.save(update_fields=["resolved_at", "event_key", "updated_at"])
        record_event(request=request, module="administration", action="update", instance=item,
                     description="Cierre de alerta manual")
        if item.repeat != "once" and request.data.get("stop") is not True:
            due = next_due(item, original_day)
            Notification.objects.create(
                company=company, rule=item.rule, event_key=f"{series}:{original_day}", manual=True, title=item.title,
                message=item.message, object_id=item.object_id, model_name=item.model_name, priority=item.priority,
                repeat=item.repeat, due_date=due, available_on=due - (item.due_date - item.available_on),
            )
        return Response(status=204)
