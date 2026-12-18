"""Procedencia e integridad del conjunto de demostración; no concede permisos."""
from django.conf import settings
from django.db import models


class DemoSeed(models.Model):
    key = models.CharField(max_length=80, unique=True)
    as_of = models.DateField()
    administrator = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    manifest = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)
