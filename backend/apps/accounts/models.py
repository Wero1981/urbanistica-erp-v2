
"""Usuarios y roles globales de Urbanística ERP V2."""

from django.contrib.auth.models import AbstractUser
from django.db import models


class Role(models.Model):
    """Define los privilegios globales del usuario."""

    ADMINISTRADOR = "administrador"
    CAPTURISTA = "capturista"
    CONSULTA = "consulta"

    ROLE_CHOICES = [
        (ADMINISTRADOR, "Administrador"),
        (CAPTURISTA, "Capturista"),
        (CONSULTA, "Consulta"),
    ]

    code = models.CharField(
        max_length=20,
        choices=ROLE_CHOICES,
        unique=True,
    )

    description = models.CharField(
        max_length=255,
        blank=True,
    )

    class Meta:
        db_table = "roles"
        verbose_name = "rol"
        verbose_name_plural = "roles"

    def __str__(self):
        return self.get_code_display()


class User(AbstractUser):
    """Usuario con privilegios globales para todas las empresas."""

    email = models.EmailField(unique=True)

    role = models.ForeignKey(
        Role,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="users",
    )

    class Meta:
        db_table = "users"

    def __str__(self):
        return self.get_full_name() or self.username


class RoleModulePermission(models.Model):
    """Los roles conservan su nivel original mientras no se configure el módulo."""

    MODULES = ("datos", "propiedades", "negocios", "finanzas", "reportes")
    LEVELS = ("none", "read", "write")
    role = models.ForeignKey(Role, on_delete=models.CASCADE, related_name="module_permissions")
    module = models.CharField(max_length=20, choices=[(key, key) for key in MODULES])
    level = models.CharField(max_length=10, choices=[(key, key) for key in LEVELS])

    class Meta:
        constraints = [models.UniqueConstraint(fields=["role", "module"], name="unique_role_module")]


class SessionAccess(models.Model):
    """Estado temporal por JWT. Solo conserva su identificador y fechas."""

    jti = models.CharField(max_length=64, primary_key=True)
    expires_at = models.DateTimeField(db_index=True)
    previous_denial = models.DateTimeField(null=True)
    last_denial = models.DateTimeField(null=True)
    revoked_at = models.DateTimeField(null=True)
    preventive = models.BooleanField(default=False)

    class Meta:
        db_table = "session_access"
