from django.core.validators import RegexValidator
from django.db import models


class PropertyType(models.Model):
    """Catálogo configurable de tipos de inmuebles."""

    name = models.CharField(max_length=100, unique=True)
    code = models.SlugField(max_length=50, unique=True)

    # Iniciales para generar el identificador patrimonial.
    # Iniciales para generar el identificador patrimonial.
    prefix = models.CharField(
        max_length=10,
        unique=True,
        validators=[
            RegexValidator(
                regex=r"^[A-Z0-9]+\Z",
                message="Solo se permiten letras mayúsculas y números.",
            )
        ],
    )

    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "properties_types"
        ordering = ["code"]

    def __str__(self):
        return self.name
