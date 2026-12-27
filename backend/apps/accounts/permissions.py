"""Autorización global, independiente de la empresa seleccionada."""
from rest_framework.permissions import BasePermission, SAFE_METHODS
from .models import Role, RoleModulePermission


def role_code(user):
    if not user or not user.is_authenticated or not user.is_active:
        return None
    return getattr(user.role, "code", None)


class HasGlobalRole(BasePermission):
    message = "El usuario no tiene un rol global válido."

    def has_permission(self, request, view):
        return role_code(request.user) in dict(Role.ROLE_CHOICES)


class IsGlobalAdministrator(BasePermission):
    message = "Solo el administrador puede administrar usuarios."

    def has_permission(self, request, view):
        return role_code(request.user) == Role.ADMINISTRADOR


def default_module_level(role):
    return {Role.ADMINISTRADOR: "write", Role.CAPTURISTA: "write", Role.CONSULTA: "read"}.get(role.code, "none")


def module_levels(role):
    levels = dict.fromkeys(RoleModulePermission.MODULES, default_module_level(role))
    if role.code in (Role.CAPTURISTA, Role.CONSULTA):
        levels.update((entry.module, entry.level) for entry in role.module_permissions.all() if entry.module in levels)
    return levels


class ModulePermission(HasGlobalRole):
    module = None
    message = "Su rol no permite esta operación en el módulo."

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        if request.method == "DELETE":
            return role_code(request.user) == Role.ADMINISTRADOR
        module = getattr(view, "permission_module", None) or self.module
        level = module_levels(request.user.role).get(module)
        return level == "write" or (level == "read" and request.method in SAFE_METHODS)
