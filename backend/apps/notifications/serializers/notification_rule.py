from rest_framework import serializers

from apps.accounts.models import Role
from ..models import NotificationRule, NotificationRuleCompany


class RuleSettingsSerializer(serializers.Serializer):
    priority = serializers.ChoiceField(choices=NotificationRule.Priority.choices)
    frequency = serializers.ChoiceField(choices=NotificationRule.Frequency.choices)
    is_active = serializers.BooleanField()
    info_days = serializers.IntegerField(min_value=0, max_value=32767, allow_null=True)
    warning_days = serializers.IntegerField(min_value=0, max_value=32767, allow_null=True)
    critical_days = serializers.IntegerField(min_value=0, max_value=32767, allow_null=True)
    threshold = serializers.IntegerField(min_value=1, allow_null=True)
    recipient_roles = serializers.ListField(
        child=serializers.ChoiceField(choices=Role.ROLE_CHOICES), allow_empty=False
    )

    def validate(self, attrs):
        rule = self.context["rule"]
        local = self.context["local"]
        allowed = set(NotificationRuleCompany.OVERRIDES)
        if not local:
            allowed.add("recipient_roles")
        if not rule.code.endswith("_EXPIRING"):
            allowed -= {"info_days", "warning_days", "critical_days"}
        if rule.code not in ("SECURITY_LOGIN_FAILED", "SECURITY_ACCESS_DENIED"):
            allowed.discard("threshold")
        if not attrs or set(self.initial_data) - allowed:
            raise serializers.ValidationError("Campos no admitidos para esta regla.")
        if rule.is_protected and any(key in attrs for key in ("is_active", "priority", "recipient_roles")):
            raise serializers.ValidationError("No se puede desproteger una alerta de seguridad.")
        if "threshold" in attrs and attrs["threshold"] is None and not local:
            raise serializers.ValidationError("Indique el límite de intentos.")
        return attrs

    def get_fields(self):
        fields = super().get_fields()
        if self.context["local"]:
            fields["is_active"].allow_null = True
            for key in ("priority", "frequency"):
                fields[key].allow_blank = True
        return fields


def rule_data(rule, override=None):
    effective = override.effective_rule() if override else rule
    fields = NotificationRuleCompany.OVERRIDES
    return {
        "code": rule.code, "name": rule.name, "description": rule.description,
        "module": rule.module, "module_label": rule.get_module_display(),
        "is_protected": rule.is_protected,
        "recipient_roles": sorted(role.code for role in rule.recipient_roles.all()) or [Role.ADMINISTRADOR],
        "overrides": {key: getattr(override, key) for key in fields} if override else {},
        **{key: getattr(effective, key) for key in fields},
    }
