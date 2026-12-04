"""Catálogo de tipos de negocios."""

from django.db import models


class BusinessType(models.Model):

    name = models.CharField(
        max_length=100,
        unique=True,
    )

    code = models.SlugField(
        max_length=50,
        unique=True,
    )

    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name
