from apps.accounts.permissions import ModulePermission
from apps.companies.services.company_context import get_active_company


class PropertyPermission(ModulePermission):
    module = "propiedades"

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        get_active_company(request)
        return True
