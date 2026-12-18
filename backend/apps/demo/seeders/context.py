"""Creación validada, procedencia y archivos compensables ante rollback."""
import hashlib
import json

from django.core import serializers
from django.core.management.base import CommandError


def snapshot(instance):
    instance.refresh_from_db()
    return json.loads(serializers.serialize("json", [instance]))[0]


class SeedContext:
    def __init__(self, administrator, as_of, dry_run=False):
        self.administrator = administrator
        self.as_of = as_of
        self.dry_run = dry_run
        self.records = {}
        self.files = []
        self.file_manifest = []

    def track(self, instance):
        instance.full_clean()
        self.records[(instance._meta.label_lower, str(instance.pk))] = instance
        return instance

    def create(self, model_class, **data):
        instance = model_class(**data)
        instance.full_clean()
        instance.save()
        return self.track(instance)

    def collision(self, queryset, label):
        if queryset.exists():
            raise CommandError(f"Colisión con registros existentes: {label}. No se modificó información ajena.")

    def manifest(self):
        return {"records": [snapshot(obj) for obj in self.records.values()],
                "files": self.file_manifest}

    def cleanup(self):
        errors = []
        for storage, name in reversed(self.files):
            try:
                storage.delete(name)
            except Exception as exc:
                errors.append(f"{name}: {exc}")
        if errors:
            raise CommandError("Rollback realizado; no se pudieron limpiar estos archivos: " + "; ".join(errors))


def digest(content):
    return hashlib.sha256(content).hexdigest()
