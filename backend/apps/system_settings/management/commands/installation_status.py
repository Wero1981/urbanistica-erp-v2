import json

from django.core.management.base import BaseCommand

from apps.accounts.models import Role
from apps.system_settings.models import Installation
from ..administrators import installation_administrators


class Command(BaseCommand):
    help = "Informa el estado de la instalación en JSON sin datos personales."

    def handle(self, *args, **options):
        installation = Installation.objects.get(pk=1)
        codes = set(Role.objects.values_list("code", flat=True))
        roles = {code: code in codes for code, _ in Role.ROLE_CHOICES}
        admin = installation_administrators().exists()
        return json.dumps({
            "installation_id": str(installation.installation_id),
            "name": installation.name or None,
            "roles": roles,
            "has_active_admin": admin,
            "initialized": bool(installation.name.strip() and all(roles.values()) and admin),
        })
