from rest_framework import serializers


class DashboardPeriodSerializer(serializers.Serializer):
    """Valida el periodo solicitado para el dashboard."""

    start_date = serializers.DateField()
    end_date = serializers.DateField()

    def validate(self, attrs):
        start_date = attrs["start_date"]
        end_date = attrs["end_date"]

        if start_date > end_date:
            raise serializers.ValidationError(
                {
                    "end_date": (
                        "La fecha final no puede ser anterior a la fecha inicial."
                    ),
                }
            )

        if (end_date - start_date).days > 730:
            raise serializers.ValidationError(
                {
                    "end_date": ("El periodo no puede superar los 730 días."),
                }
            )

        return attrs
