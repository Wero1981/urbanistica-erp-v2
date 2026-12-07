"""Serialización del resumen de participaciones."""

from rest_framework import serializers


class ParticipationSummarySerializer(serializers.Serializer):
    date = serializers.DateField(required=False)
