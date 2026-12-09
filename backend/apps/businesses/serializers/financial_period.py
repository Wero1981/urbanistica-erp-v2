from rest_framework import serializers

from ..models import FinancialPeriodClose


class FinancialRangeSerializer(serializers.Serializer):
    start = serializers.DateField(required=False)
    end = serializers.DateField(required=False)

    def validate(self, attrs):
        if "start" in attrs and "end" in attrs and attrs["end"] < attrs["start"]:
            raise serializers.ValidationError({"to": "La fecha final debe ser igual o posterior a la inicial."})
        return attrs

    @classmethod
    def from_query(cls, params):
        serializer = cls(data={
            field: params[key]
            for field, key in (("start", "from"), ("end", "to"))
            if key in params
        })
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data


class FinancialPeriodCloseSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinancialPeriodClose
        fields = ("id", "period_start", "period_end", "closed_at")
        read_only_fields = ("id", "closed_at")
