"""Punto de entrada explícito; no se invoca desde migraciones ni arranque."""
from contextlib import contextmanager
from datetime import date
import signal
import threading

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import DatabaseError
from rest_framework.exceptions import ValidationError

from apps.demo.seeders.runner import seed_demo


@contextmanager
def handle_cancellation():
    def cancel(signum, frame):
        raise CommandError("Generación cancelada; se revertirán los registros y archivos de esta ejecución.")
    previous = None
    if threading.current_thread() is threading.main_thread():
        previous = signal.signal(signal.SIGTERM, cancel)
    try:
        yield
    finally:
        if previous is not None:
            signal.signal(signal.SIGTERM, previous)


class Command(BaseCommand):
    help = "Genera y verifica DEMOENC y DEMOALT sin sobrescribir registros existentes."

    def add_arguments(self, parser):
        parser.add_argument("--admin", required=True, help="Username de un administrador global activo existente.")
        parser.add_argument("--as-of", type=date.fromisoformat, help="Fecha de referencia YYYY-MM-DD; por defecto hoy en la primera ejecución.")
        parser.add_argument("--dry-run", action="store_true", help="Valida con rollback sin persistir registros ni escribir archivos.")

    def handle(self, *args, **options):
        try:
            with handle_cancellation():
                result = seed_demo(options["admin"], options["as_of"], options["dry_run"])
        except KeyboardInterrupt as exc:
            raise CommandError("Generación interrumpida; se revirtieron los registros y archivos de esta ejecución.") from exc
        except (DjangoValidationError, ValidationError, DatabaseError, OSError) as exc:
            raise CommandError(f"No se pudo generar la demostración: {exc}") from exc
        action = "Simulación validada, sin persistencia" if result["dry_run"] else (
            "Demostración creada" if result["created"] else "Demostración existente verificada, sin cambios")
        self.stdout.write(self.style.SUCCESS(
            f"{action}. Empresas: {', '.join(result['companies'])}. "
            f"Referencia: {result['as_of']}. Registros: {result['records']}."))
        self.stdout.write("Sin certificados FIEL/sellos ni fotografías: los modelos actuales no ofrecen galería fotográfica.")
