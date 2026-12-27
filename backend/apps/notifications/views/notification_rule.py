from functools import partial

from django.core.exceptions import ValidationError as ModelError
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.accounts.permissions import IsGlobalAdministrator
from apps.audit.services import audit_snapshot, record_event
from apps.companies.models import Company
from ..models import NotificationRule, NotificationRuleCompany
from ..serializers.notification_rule import RuleSettingsSerializer, rule_data
from ..services.engine import refresh, refresh_all


def catalog():
    return NotificationRule.objects.exclude(code__startswith="MANUAL_")


class RuleListView(APIView):
    permission_classes = [IsGlobalAdministrator]

    def get(self, request, company_id=None):
        rules = catalog().prefetch_related("recipient_roles")
        settings = {}
        if company_id is not None:
            company = get_object_or_404(Company, pk=company_id, is_active=True)
            rules = rules.exclude(module="security")
            settings = {item.rule_id: item for item in company.notification_settings.select_related("rule")}
        return Response([rule_data(rule, settings.get(rule.pk)) for rule in rules])


class RuleView(APIView):
    permission_classes = [IsGlobalAdministrator]

    @transaction.atomic
    def patch(self, request, code, company_id=None):
        rule = get_object_or_404(catalog().select_for_update(), code=code)
        local = company_id is not None
        company = None
        target = rule
        if local:
            if rule.module == "security":
                raise ValidationError("Seguridad se configura globalmente.")
            company = get_object_or_404(Company.objects.select_for_update(), pk=company_id, is_active=True)
            target = rule.company_settings.filter(company=company).first() or NotificationRuleCompany(
                rule=rule, company=company
            )
        serializer = RuleSettingsSerializer(data=request.data, partial=True, context={"rule": rule, "local": local})
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        codes = values.pop("recipient_roles", None)
        before = audit_snapshot(target)
        for key, value in values.items():
            setattr(target, key, value)
        try:
            target.full_clean()
            if not local:
                # Un cambio global también debe respetar los rangos heredados.
                for item in rule.company_settings.all():
                    item.rule = rule
                    item.clean()
        except ModelError as error:
            raise ValidationError(error.message_dict) from error
        target.save()
        if codes:
            roles = list(Role.objects.filter(code__in=codes))
            if len(roles) != len(codes):
                raise ValidationError("Seleccione roles existentes sin repetir.")
            rule.recipient_roles.set(roles)
        if before != audit_snapshot(target):
            record_event(request=request, company=company, module="administration", action="update",
                         instance=target, before=before, description=f"Configuración de alerta · {code}")
            transaction.on_commit(partial(refresh, company_id) if local else refresh_all, robust=True)
        return Response(rule_data(rule, target if local else None))


class CompanyRuleView(RuleView):
    @transaction.atomic
    def delete(self, request, company_id, code):
        rule = get_object_or_404(catalog().select_for_update(), code=code)
        item = get_object_or_404(rule.company_settings, company_id=company_id)
        before = audit_snapshot(item)
        for key in item.OVERRIDES:
            setattr(item, key, getattr(NotificationRuleCompany(), key))
        record_event(request=request, company=item.company, module="administration", action="delete",
                     instance=item, before=before, description=f"Restaurar configuración global · {code}")
        item.delete()
        transaction.on_commit(partial(refresh, company_id), robust=True)
        return Response(status=204)
