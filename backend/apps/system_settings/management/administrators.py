from django.contrib.auth.hashers import UNUSABLE_PASSWORD_PREFIX

from apps.accounts.models import Role, User


def installation_administrators():
    """Cuentas globales activas que el instalador puede reconocer sin elevar privilegios."""
    return User.objects.filter(
        is_active=True, is_staff=False, is_superuser=False, role__code=Role.ADMINISTRADOR,
    ).exclude(password="").exclude(password__startswith=UNUSABLE_PASSWORD_PREFIX)
