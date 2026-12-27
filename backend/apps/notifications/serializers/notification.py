from rest_framework import serializers

from ..models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    company = serializers.SerializerMethodField()

    def get_company(self, obj):
        return (obj.company.trade_name or obj.company.name) if obj.company_id else "Global"

    code = serializers.CharField(source="rule.code")
    module = serializers.CharField(source="rule.module")
    unread = serializers.BooleanField(source="is_unread", default=False)
    read_at = serializers.DateTimeField(allow_null=True)
    snoozed_until = serializers.DateTimeField(allow_null=True)
    status = serializers.SerializerMethodField()

    def get_status(self, obj):
        return "resolved" if obj.resolved_at else "active"

    class Meta:
        model = Notification
        fields = ("id", "company_id", "company", "manual", "available_on", "repeat", "code", "module", "priority", "title", "message", "object_id",
                  "model_name", "due_date", "status", "created_at", "resolved_at", "unread",
                  "read_at", "snoozed_until")
        read_only_fields = fields


class SnoozeSerializer(serializers.Serializer):
    days = serializers.ChoiceField(choices=(1, 3, 7))
