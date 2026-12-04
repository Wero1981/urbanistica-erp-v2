from  django.db import models

class PropertySequence(models.Model):
    """Control de consecutivos patrimoniales para cada empresa y tipo."""

    company = models.ForeignKey(
        "companies.Company",
        on_delete=models.PROTECT,
        related_name="property_sequences",
    )

    property_type = models.ForeignKey(
        "properties.PropertyType",
        on_delete=models.PROTECT,
        related_name="sequences",
    )

    last_number = models.PositiveBigIntegerField(default=0)

    class Meta:
        db_table = "properties_sequences"

        constraints = [
            models.UniqueConstraint(
                fields=["company", "property_type"],
                name="unique_property_sequence_per_company_and_type",
            )
        ]

    def __str__(self):
        return f"{self.property_type.prefix} -{self.last_number:04d}"
