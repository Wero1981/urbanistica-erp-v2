from django.core.management.base import BaseCommand

from ...services.engine import refresh_all


class Command(BaseCommand):
    help = "Recalcula alertas de seguridad y de todas las empresas."

    def handle(self, *args, **options):
        refresh_all()
        self.stdout.write(self.style.SUCCESS("Alertas actualizadas."))
