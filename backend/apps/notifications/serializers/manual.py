from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from apps.accounts.models import Role
from apps.properties.models import Property, Vehicle


class ManualSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=150)
    message = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
    module = serializers.ChoiceField(choices=("companies", "properties", "vehicles"))
    object_id = serializers.IntegerField(required=False, min_value=1, allow_null=True, max_value=2**63 - 1)
    due_date = serializers.DateField()
    advance_days = serializers.IntegerField(min_value=0, max_value=3650, default=0)
    priority = serializers.ChoiceField(choices=("info", "warning", "critical"))
    repeat = serializers.ChoiceField(choices=("once", "monthly", "yearly"), default="once")
    recipient_roles = serializers.ListField(child=serializers.ChoiceField(choices=Role.ROLE_CHOICES), allow_empty=False)

    def validate(self, attrs):
        company = self.context["company"]
        if attrs["due_date"] < timezone.localdate() or attrs["due_date"].year > 9998:
            raise serializers.ValidationError("Revise la fecha de vencimiento. Debe ser hoy o posterior.")
        attrs["available_on"] = attrs["due_date"] - timedelta(days=attrs.pop("advance_days"))
        roles = set(attrs["recipient_roles"])
        roles.add(Role.ADMINISTRADOR)
        attrs["recipient_roles"] = list(Role.objects.filter(code__in=roles))
        if len(attrs["recipient_roles"]) != len(roles):
            raise serializers.ValidationError("El rol indicado no existe.")
        target = company
        model = {"properties": Property, "vehicles": Vehicle}.get(attrs["module"])
        if model:
            target = model.objects.filter(pk=attrs.get("object_id"), asset__company=company, asset__status="active").first()
            if not target:
                raise serializers.ValidationError("Seleccione un registro activo de esta empresa.")
        attrs["object_id"] = str(target.pk)
        attrs["model_name"] = target._meta.label_lower
        return attrs
