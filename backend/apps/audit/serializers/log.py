from rest_framework import serializers

from ..models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        fields = (
            "id", "created_at", "username", "user_id", "company_name", "company_id",
            "module", "action", "success", "ip_address", "user_agent", "description",
            "model_name", "object_id", "old_values", "new_values",
        )
        read_only_fields = fields


class AuditFiltersSerializer(serializers.Serializer):
    username = serializers.CharField(required=False, max_length=150)
    company = serializers.CharField(required=False, max_length=255)
    module = serializers.ChoiceField(required=False, choices=AuditLog.Module.choices)
    action = serializers.ChoiceField(required=False, choices=AuditLog.Action.choices)
    success = serializers.BooleanField(required=False)
    start = serializers.DateField(required=False)
    end = serializers.DateField(required=False)

    def validate(self, attrs):
        if "start" in attrs and "end" in attrs and attrs["start"] > attrs["end"]:
            raise serializers.ValidationError("La fecha inicial debe ser anterior o igual a la final.")
        return attrs
