# Funciones exclusivas del proyecto de producción, tras validar compose.sh.
service_exec() {
    "${COMPOSE[@]}" exec -T "$@"
}

manage_task() {
    "${COMPOSE[@]}" -f docker/compose.task.yaml run --rm --no-deps -T backend python manage.py "$@"
}

export_ca() {
    service_exec caddy sh /usr/local/bin/export-ca.sh
    service_exec backend python manage.py shell -v 0 -c '
from apps.system_settings.deployment import public_ca
ca = public_ca()
if not ca:
    raise SystemExit("CA pública ilegible o inválida")
print("SHA-256 de la CA:", ca[0]["sha256"])'
}

start_production() {
    "${COMPOSE[@]}" up -d --no-recreate --wait db
    "${COMPOSE[@]}" up -d --no-deps --wait backend
    "${COMPOSE[@]}" up -d --no-deps --wait frontend
    "${COMPOSE[@]}" up -d --no-deps --wait caddy
    export_ca
}

initialize_production() {
    local name first last username email status
    exec 9<"$ENV_FILE"
    flock -n 9 || { echo "Ya hay otra inicialización en curso."; return 1; }
    "${COMPOSE[@]}" up -d --no-recreate --wait db
    manage_task check --deploy
    manage_task migrate --noinput
    manage_task collectstatic --noinput --verbosity 0
    manage_task import_postal_code
    status=$(manage_task installation_status)
    status=$(python3 -c 'import json, sys; print(json.load(sys.stdin)["initialized"])' <<<"$status")
    if [[ "$status" != True ]]; then
        [[ -t 0 ]] || { echo "Se necesita una terminal interactiva para crear el administrador."; return 1; }
        read -r -p "Nombre de instalación: " name
        read -r -p "Nombre del administrador: " first
        read -r -p "Apellidos: " last
        read -r -p "Usuario: " username
        read -r -p "Correo: " email
        # El comando de Django solicita y confirma la contraseña con getpass.
        "${COMPOSE[@]}" -f docker/compose.task.yaml run --rm --no-deps backend python manage.py initialize_installation \
            --installation-name="$name" --first-name="$first" --last-name="$last" \
            --username="$username" --email="$email"
    fi
    start_production
    diagnose_production
}

probe_url() {
    local url=$1 expected=$2 code
    code=$(curl -q --noproxy '*' --ipv4 --silent --show-error --max-time 15 \
        --cacert "$cert" -o /dev/null -w '%{http_code}' "$url")
    echo "$code $url"
    [[ "$code" == "$expected" ]] || { echo "Se esperaba HTTP $expected"; return 1; }
}

diagnose_production() (
    set -euo pipefail
    local cert http https required route
    "${COMPOSE[@]}" ps -a
    "${COMPOSE[@]}" ps -a --format json | python3 -c '
import json,sys
services = {row["Service"] for row in map(json.loads,sys.stdin) if row.get("Health") == "healthy"}
if services != {"db","backend","frontend","caddy"}:
    raise SystemExit("Hay servicios ausentes o sin salud confirmada")'
    service_exec backend python manage.py check
    service_exec backend python manage.py check --deploy
    service_exec backend python manage.py migrate --check
    service_exec backend python manage.py makemigrations --check --dry-run
    service_exec frontend nginx -t
    service_exec caddy caddy validate --config /etc/caddy/Caddyfile
    service_exec caddy cmp /data/caddy/pki/authorities/local/root.crt /public/Urbanistica-CA.crt
    cert=$(mktemp)
    trap 'rm -f "$cert"' EXIT
    service_exec backend cat /app/public/Urbanistica-CA.crt > "$cert"
    openssl x509 -in "$cert" -noout -fingerprint -sha256 -checkend 0
    http="http://localhost:$(service_exec caddy printenv ERP_HTTP_PORT)"
    https="https://localhost:$(service_exec caddy printenv ERP_HTTPS_PORT)"
    required=$(service_exec caddy printenv ERP_REDIRECT)
    if [[ "$required" == true ]]; then
        probe_url "$http/" 308
    else
        probe_url "$http/" 200
        probe_url "$http/admin/login/" 200
    fi
    probe_url "$https/" 200
    probe_url "$https/administracion/auditoria" 200
    probe_url "$https/admin/login/" 200
    probe_url "$https/static/admin/css/base.css" 200
    # OPTIONS no requiere credenciales y evita provocar intentos de acceso denegado.
    curl -q --noproxy '*' -4fsS --max-time 15 --cacert "$cert" -X OPTIONS "$https/api/auth/login/" -o /dev/null
    for route in private media company-documents property-documents system-report public; do
        probe_url "$https/$route/test.pdf" 404
    done
    service_exec caddy printenv ERP_HTTPS_SITES
    if [[ "$required" == false ]]; then service_exec caddy printenv ERP_HTTP_SITES; fi
    service_exec backend python manage.py shell -v 0 -c '
import json
from django.core.management import call_command
from io import StringIO
from apps.locations.models import PostalCode
from apps.properties.models import PropertyType
from apps.businesses.models import BusinessType
from apps.notifications.models import NotificationRule
from apps.demo.models import DemoSeed
from apps.system_settings.deployment import public_ca
catalogs = {m.__name__: m.objects.count() for m in (PropertyType, BusinessType, NotificationRule, PostalCode)}
print("Catálogos:", catalogs)
state = json.loads(call_command("installation_status", stdout=StringIO()))
print("Inicializada:", state["initialized"], "Roles:", state["roles"])
if DemoSeed.objects.exists():
    raise SystemExit("Se detectó una carga de demostración")
print("Sin cargas DemoSeed registradas.")
if not public_ca() or not all(catalogs.values()) or not state["initialized"]:
    raise SystemExit("Inicialización incompleta. Revise los catálogos, la CA y el administrador.")'
)
