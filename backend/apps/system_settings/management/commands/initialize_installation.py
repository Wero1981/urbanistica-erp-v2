import getpass
import sys
import warnings

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError, transaction

from apps.accounts.models import Role, User
from apps.audit.models import AuditLog
from apps.audit.services import audit_snapshot, record_event
from apps.system_settings.models import Installation
from ..administrators import installation_administrators


def read_password(pipe):
    try:
        if pipe:
            if sys.stdin.isatty():
                raise CommandError("Use una tubería privada para --password-stdin.")
            # Windows puede usar una página de códigos local al redirigir stdin.
            stream = getattr(sys.stdin, "buffer", sys.stdin)
            line = stream.readline(4 * 4096 + 3)
            if isinstance(line, bytes):
                line = line.decode("utf-8")
            if not line.endswith("\n") or stream.read(1):
                raise CommandError("Se requiere una sola línea completa de contraseña.")
            value = line.removesuffix("\n").removesuffix("\r")
            if value.startswith("\ufeff") or any(char in value for char in "\x00\r\n"):
                raise CommandError("Formato de contraseña no válido.")
        else:
            # Impedir el modo alternativo con eco cuando no hay terminal segura.
            with warnings.catch_warnings():
                warnings.simplefilter("error", getpass.GetPassWarning)
                value = getpass.getpass("Contraseña del administrador: ")
                if value != getpass.getpass("Confirme la contraseña: "):
                    raise CommandError("Las contraseñas no coinciden.")
    except (getpass.GetPassWarning, EOFError, OSError, UnicodeError):
        raise CommandError("No se pudo leer la contraseña de forma segura.") from None
    if not value.strip() or len(value) > 4096:
        raise CommandError("Longitud de contraseña no válida.")
    return value


class Command(BaseCommand):
    help = "Inicializa una instalación nueva sin alterar cuentas existentes."

    def add_arguments(self, parser):
        parser.allow_abbrev = False
        for field in ("installation-name", "first-name", "last-name", "username", "email"):
            parser.add_argument("--" + field, required=True)
        parser.add_argument("--password-stdin", action="store_true",
                            help="Leer una línea desde una tubería privada sin terminal.")

    def handle(self, *args, **options):
        name = options["installation_name"].strip()
        identity = {key: options[key].strip() for key in ("first_name", "last_name", "username", "email")}
        if not name or not all(identity.values()):
            raise CommandError("Complete todos los campos de instalación.")
        candidate = User(**identity, is_active=True, is_staff=False, is_superuser=False)
        try:
            candidate.full_clean(exclude=["role", "password"], validate_unique=False)
            Installation._meta.get_field("name").clean(name, None)
            # La espera de entrada interactiva no debe mantener bloqueada la instalación.
            new_account = not User.objects.exists()
            if new_account or options["password_stdin"]:
                password = read_password(options["password_stdin"])
            if new_account:
                validate_password(password, user=candidate)
                candidate.set_password(password)
            return self.initialize(name, candidate)
        except ValidationError as error:
            raise CommandError(" ".join(error.messages)) from None
        except IntegrityError:
            raise CommandError("Conflicto de inicialización. Revise el estado de la instalación.") from None

    @transaction.atomic
    def initialize(self, name, candidate):
        installation = Installation.objects.select_for_update().get(pk=1)
        if installation.name.strip() and installation.name != name:
            raise CommandError("El nombre de la instalación no coincide.")
        retry = User.objects.exists()
        if retry:
            existing = installation_administrators().select_for_update().filter(username=candidate.username).first()
            fields = ("username", "email", "first_name", "last_name")
            if not existing or any(getattr(existing, key) != getattr(candidate, key) for key in fields):
                raise CommandError("Ya existen usuarios y la solicitud no coincide con la instalación.")
        elif not candidate.password:
            raise CommandError("Cambió el estado de la instalación. Vuelva a intentarlo.")
        roles = {code: Role.objects.get_or_create(code=code, defaults={"description": label})[0]
                 for code, label in Role.ROLE_CHOICES}
        if not retry:
            candidate.role = roles[Role.ADMINISTRADOR]
            candidate.save(force_insert=True)
        if not installation.name.strip():
            before = audit_snapshot(installation)
            installation.name = name
            installation.save(update_fields=["name"])
            record_event(module=AuditLog.Module.ADMINISTRATION, action=AuditLog.Action.UPDATE,
                         instance=installation, before=before, description="Inicialización de instalación")
        return "Instalación inicializada."
