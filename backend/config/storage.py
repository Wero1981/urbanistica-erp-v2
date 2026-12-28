from django.core.exceptions import ImproperlyConfigured
from django.core.files.storage import FileSystemStorage


class LegacyDocumentStorage(FileSystemStorage):
    """Los históricos se entregan exclusivamente desde las vistas autenticadas."""

    def url(self, name):
        raise ValueError("Los documentos históricos requieren una descarga autenticada.")


def check_private_roots(static_root, *roots):
    public = static_root.resolve()
    for root in roots:
        if root and (root.is_relative_to(public) or public.is_relative_to(root)):
            raise ImproperlyConfigured("Los documentos deben estar separados de DJANGO_STATIC_ROOT.")
