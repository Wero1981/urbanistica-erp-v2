"""Validaciones compartidas únicamente por los catálogos editables."""
from django.db import IntegrityError, transaction
from rest_framework import serializers


class ActiveCatalogReference(serializers.PrimaryKeyRelatedField):
    """Evita que una baja concurrente invalide una captura en curso."""

    def get_queryset(self):
        rows = super().get_queryset().filter(is_active=True)
        return rows.select_for_update() if transaction.get_connection().in_atomic_block else rows


class CatalogSerializer(serializers.ModelSerializer):
    def to_internal_value(self, data):
        if isinstance(data, dict):
            if set(data) - set(self.fields) or "id" in data:
                raise serializers.ValidationError({"detail": "Se enviaron campos no permitidos."})
            if not data:
                raise serializers.ValidationError({"detail": "Indique los cambios."})
            for field in ("name", "code", "prefix", "kind"):
                if field in data and not isinstance(data[field], str):
                    raise serializers.ValidationError({field: "Ingrese un texto válido."})
            if "name" in data:
                data = data.copy()
                data["name"] = " ".join(data["name"].split())
        return super().to_internal_value(data)


class GlobalTypeSerializer(CatalogSerializer):
    def validate(self, attrs):
        rows = self.Meta.model.objects.all()
        if self.instance:
            rows = rows.exclude(pk=self.instance.pk)
        for field in ("code", "prefix", "name"):
            if field not in attrs:
                continue
            if self.instance and field != "name" and attrs[field] != getattr(self.instance, field):
                raise serializers.ValidationError({field: "La clave original es permanente."})
            if rows.filter(**{field + "__iexact": attrs[field]}).exists():
                raise serializers.ValidationError({field: "Ya existe un registro con este valor."})
        return attrs

    def save(self, **kwargs):
        try:
            with transaction.atomic():
                return super().save(**kwargs)
        except IntegrityError as exc:
            raise serializers.ValidationError("El nombre o la clave ya se registró.") from exc
