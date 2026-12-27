from django.db import models
from django.core.exceptions import ValidationError


class NotificationRule(models.Model):
    """Configuración general de las reglas de alertas."""

    class Module(models.TextChoices):
        COMPANIES = "companies", "Empresas"
        PARTNERS = "partners", "Socios"
        REPRESENTATIVES = "representatives", "Representantes legales"
        DOCUMENTS = "documents", "Documentación fiscal"
        PROPERTIES = "properties", "Inmuebles"
        VEHICLES = "vehicles", "Vehículos"
        SECURITY = "security", "Seguridad"

    class Priority(models.TextChoices):
        INFO = "info", "Informativa"
        WARNING = "warning", "Preventiva"
        CRITICAL = "critical", "Crítica"

    class Frequency(models.TextChoices):
        ONCE = "once", "Una sola vez"
        DAILY = "daily", "Diariamente"
        WEEKLY = "weekly", "Semanalmente"
        MONTHLY = "monthly", "Mensualmente"

    # Identificación de la regla

    code = models.CharField(
        max_length=80,
        unique=True,
    )

    name = models.CharField(
        max_length=150,
    )

    description = models.TextField(
        blank=True,
    )

    module = models.CharField(
        max_length=30,
        choices=Module.choices,
    )

    # Configuración de la alerta

    priority = models.CharField(
        max_length=20,
        choices=Priority.choices,
        default=Priority.WARNING,
    )

    frequency = models.CharField(
        max_length=20,
        choices=Frequency.choices,
        default=Frequency.ONCE,
    )

    is_active = models.BooleanField(
        default=True,
    )

    # Días de anticipación

    info_days = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
    )

    warning_days = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
    )

    # Configuración de límites

    threshold = models.PositiveIntegerField(
        null=True,
        blank=True,
    )

    # Protección de reglas críticas

    is_protected = models.BooleanField(
        default=False,
    )

    critical_days = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
    )

    # Control de fechas

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    # Roles destinatarios

    recipient_roles = models.ManyToManyField(
        "accounts.Role",
        related_name="notification_rules",
        blank=True,
    )

    class Meta:
        db_table = "notification_rules"
        verbose_name = "Regla de notificación"
        verbose_name_plural = "Reglas de notificaciones"
        ordering = ["module", "name"]

    def clean(self):
        super().clean()

        errors = {}

        days = [
            self.info_days,
            self.warning_days,
            self.critical_days,
        ]

        configured_days = [
            day for day in days if day is not None
        ]

        if any(
            first <= second
            for first, second in zip(
                configured_days,
                configured_days[1:],
            )
        ):
            errors["info_days"] = (
                "Los días de anticipación deben seguir "
                "un orden descendente."
            )

        if self.threshold is not None and self.threshold < 1:
            errors["threshold"] = (
                "El límite debe ser mayor a cero."
            )

        if self.is_protected and not self.is_active:
            errors["is_active"] = (
                "Una regla protegida no puede desactivarse."
            )

        if errors:
            raise ValidationError(errors)

    def __str__(self):
        return self.name