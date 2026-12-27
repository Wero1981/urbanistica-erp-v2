from django.db import models

from .notification_rule import NotificationRule


class NotificationRuleCompany(models.Model):
    """Configuración particular de alertas por empresa."""

    rule = models.ForeignKey(
        NotificationRule,
        on_delete=models.PROTECT,
        related_name="company_settings",
    )

    company = models.ForeignKey(
        "companies.Company",
        on_delete=models.PROTECT,
        related_name="notification_settings",
    )

    is_active = models.BooleanField(
        null=True,
        blank=True,
        default=None,
    )

    priority = models.CharField(
        max_length=20,
        choices=NotificationRule.Priority.choices,
        blank=True,
        default="",
    )

    frequency = models.CharField(
        max_length=20,
        choices=NotificationRule.Frequency.choices,
        blank=True,
        default="",
    )

    info_days = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
    )

    warning_days = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
    )

    critical_days = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
    )

    threshold = models.PositiveIntegerField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    class Meta:
        db_table = "notification_rule_companies"

        verbose_name = "Configuración de alerta por empresa"
        verbose_name_plural = "Configuraciones de alertas por empresa"

        constraints = [
            models.UniqueConstraint(
                fields=["rule", "company"],
                name="unique_notification_rule_company",
            )
        ]

    def __str__(self):
        return f"{self.company.name} - {self.rule.name}"

    def clean(self):
        super().clean()
        if self.rule_id:
            self.effective_rule().clean()

    def effective_rule(self):
        from copy import copy
        effective = copy(self.rule)
        for field in self.OVERRIDES:
            value = getattr(self, field)
            if value not in (None, ""):
                setattr(effective, field, value)
        return effective

    OVERRIDES = ("is_active", "priority", "frequency", "info_days", "warning_days", "critical_days", "threshold")
