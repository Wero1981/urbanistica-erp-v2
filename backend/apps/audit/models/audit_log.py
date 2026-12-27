from django.db import models


class AuditLog(models.Model):
    """Registro histórico de actividades del ERP."""

    class Module(models.TextChoices):
        SYSTEM = "system", "Sistema"
        COMPANIES = "companies", "Empresas"
        PROPERTIES = "properties", "Propiedades"
        VEHICLES = "vehicles", "Vehículos"
        BUSINESSES = "businesses", "Negocios"
        FINANCE = "finance", "Finanzas"
        REPORTS = "reports", "Reportes"
        ADMINISTRATION = "administration", "Administración"

    class Action(models.TextChoices):
        LOGIN = "login", "Inicio de sesión"
        LOGOUT = "logout", "Cierre de sesión"
        LOGIN_FAILED = "login_failed", "Ingreso fallido"
        SELECT_COMPANY = "select_company", "Selección de empresa"
        NAVIGATE = "navigate", "Navegación"
        VIEW = "view", "Consulta"
        CREATE = "create", "Creación"
        UPDATE = "update", "Modificación"
        DELETE = "delete", "Eliminación"
        ACTIVATE = "activate", "Activación"
        DEACTIVATE = "deactivate", "Desactivación"
        DOWNLOAD = "download", "Descarga"
        UPLOAD = "upload", "Carga de archivo"
        EXPORT = "export", "Exportación"
        ACCESS_DENIED = "access_denied", "Acceso denegado"
        PASSWORD_CHANGE = "password_change", "Cambio de contraseña"
        PERMISSION_CHANGE = "permission_change", "Cambio de permisos"

    # Fecha y hora

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    # Información del usuario

    user_id = models.BigIntegerField(
        null=True,
        blank=True,
    )

    username = models.CharField(
        max_length=150,
        blank=True,
    )

    # Información de la empresa

    company_id = models.BigIntegerField(
        null=True,
        blank=True,
    )

    company_name = models.CharField(
        max_length=255,
        blank=True,
    )

    # Información de la operación

    module = models.CharField(
        max_length=30,
        choices=Module.choices,
    )

    action = models.CharField(
        max_length=30,
        choices=Action.choices,
    )

    model_name = models.CharField(
        max_length=100,
        blank=True,
    )

    object_id = models.CharField(
        max_length=100,
        blank=True,
    )

    description = models.TextField(
        blank=True,
    )

    # Historial de modificaciones

    old_values = models.JSONField(
        default=dict,
        blank=True,
    )

    new_values = models.JSONField(
        default=dict,
        blank=True,
    )

    # Información de conexión

    ip_address = models.GenericIPAddressField(
        null=True,
        blank=True,
    )

    user_agent = models.TextField(
        blank=True,
    )

    success = models.BooleanField(
        default=True,
    )

    class Meta:
        db_table = "audit_logs"
        verbose_name = "Registro de auditoría"
        verbose_name_plural = "Registros de auditoría"
        ordering = ["-created_at", "-id"]

        indexes = [
            models.Index(fields=["created_at"]),
            models.Index(fields=["user_id", "created_at"]),
            models.Index(fields=["company_id", "created_at"]),
            models.Index(fields=["module", "created_at"]),
            models.Index(fields=["action", "created_at"]),
        ]

    def __str__(self):
        return (
            f"{self.username or 'Sistema'} - "
            f"{self.get_action_display()}"
        )