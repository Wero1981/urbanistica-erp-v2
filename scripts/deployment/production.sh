# Funciones exclusivas del proyecto de producción, tras validar compose.sh.
service_exec() {
    "${COMPOSE[@]}" exec -T "$@"
}

manage_task() {
    "${COMPOSE[@]}" -f docker/compose.task.yaml run --rm --no-deps -T backend python manage.py "$@"
}

export_ca() {
    service_exec caddy sh /usr/local/bin/export-ca.sh || return 1
    service_exec backend python manage.py shell -v 0 -c '
from apps.system_settings.deployment import public_ca
ca = public_ca()
if not ca:
    raise SystemExit("CA pública ilegible o inválida")
print("SHA-256 de la CA:", ca[0]["sha256"])'
}

validate_caddy() {
    if ! "${DOCKER[@]}" image inspect "$caddy_image" >/dev/null 2>&1; then
        "${DOCKER[@]}" info >/dev/null 2>&1 || { echo "Docker local inaccesible. Revise el servicio y los permisos."; return 1; }
        if [[ $1 == config ]]; then
            echo "Pendiente validar Caddyfile. Ejecute docker pull $caddy_image y repita prod config. init y up lo validarán antes de acceder a MariaDB."
            return
        fi
        "${DOCKER[@]}" pull "$caddy_image"
    fi
    # El validador nunca monta los volúmenes ni las claves de la instalación.
    if ! "${DOCKER[@]}" run --rm --network none --tmpfs /data --tmpfs /config \
        --mount "type=bind,src=$PWD/docker/caddy/Caddyfile,dst=/etc/caddy/Caddyfile,readonly" \
        "${caddy_env[@]}" "$caddy_image" caddy validate --config /etc/caddy/Caddyfile \
        2>&1 | python3 scripts/deployment/diagnostics.py; then
        echo "Falló la validación de Caddy. Revise docker/caddy/Caddyfile y ERP_*_SITES. Repita prod config."
        return 1
    fi
    echo "Caddyfile validado con $caddy_image."
}

prepare_production() {
    exec 9<"$ENV_FILE"
    flock -n 9 || { echo "Ya hay otra operación de producción en curso."; return 1; }
    validate_caddy "$ACTION"
}

report_service() {
    local service=$1
    "${COMPOSE[@]}" ps -a --format json "$service" | python3 -c '
import json, sys
row = json.loads(next(sys.stdin, "{}"))
print(sys.argv[1], "estado:", row.get("State") or "ausente", "salud:", row.get("Health") or "sin informe",
      "salida:", row.get("ExitCode", "-"))' "$service"
    "${COMPOSE[@]}" logs --timestamps --no-color --tail=40 "$service" 2>&1 | python3 scripts/deployment/diagnostics.py
    local next=up
    if [[ $ACTION == init && $service == db ]]; then next=init; fi
    echo "Corrija $service y ejecute bash scripts/deployment/compose.sh prod $next"
}

wait_service() {
    local service=$1
    shift
    if ! "${COMPOSE[@]}" up -d "$@" --wait --wait-timeout 180 "$service" 2>&1 |
        python3 scripts/deployment/diagnostics.py; then
        report_service "$service"
        return 1
    fi
    echo "$service saludable."
}

start_application() {
    wait_service backend --no-deps
    wait_service frontend --no-deps
    # Un fallo al publicar puertos puede dejar un contenedor creado sin enlaces útiles.
    local state
    state=$("${COMPOSE[@]}" ps -a --format '{{.State}}' caddy)
    if [[ $state == created ]]; then
        wait_service caddy --no-deps --force-recreate
    else
        wait_service caddy --no-deps
    fi
    export_ca || { echo "Falló la exportación o lectura de la CA. Revise public_data y repita prod up."; return 1; }
}

start_production() {
    prepare_production
    wait_service db --no-recreate
    if ! manage_task installation_status 2>/dev/null | python3 -c '
import json,sys
try:
    sys.exit(0 if json.load(sys.stdin)["initialized"] else 1)
except ValueError:
    sys.exit(1)'; then
        echo "No se pudo confirmar la instalación y el administrador. Revise la conexión a MariaDB y ejecute bash scripts/deployment/compose.sh prod init."
        return 1
    fi
    echo "Instalación y administrador existentes. Se conservan."
    start_application
    verify_access
}

initialize_production() {
    local name first last username email status
    prepare_production
    wait_service db --no-recreate
    manage_task check --deploy
    manage_task migrate --noinput
    manage_task collectstatic --noinput --verbosity 0
    manage_task import_postal_code
    echo "Migraciones, estáticos y catálogo completados."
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
    else
        echo "Instalación y administrador existentes. Se conservan."
    fi
    echo "Administrador confirmado."
    start_application
    diagnose_production
}

probe_url() {
    local url=$1 expected=$2 code
    code=$(curl -q --noproxy '*' --retry 3 --retry-connrefused --silent --show-error --max-time 15 \
        --cacert "$cert" -o /dev/null -w '%{http_code}' "$url") || { echo "Sin acceso a $url"; return 1; }
    echo "$code $url"
    [[ "$code" == "$expected" ]] || { echo "Se esperaba HTTP $expected"; return 1; }
}

verify_access() (
    set -euo pipefail
    local cert http https required route
    trap 'echo "Revise puertos, DNS y confianza en la CA. Tras corregir, ejecute bash scripts/deployment/compose.sh prod up." >&2' ERR
    cert=$(mktemp)
    trap 'rm -f "$cert"' EXIT
    service_exec backend cat /app/public/Urbanistica-CA.crt > "$cert"
    openssl x509 -in "$cert" -noout -fingerprint -sha256 -checkend 0
    required=$(service_exec caddy printenv ERP_REDIRECT)
    local sites
    sites=$(service_exec caddy printenv ERP_HTTP_SITES)
    local -a addresses
    read -ra addresses <<<"${sites//,/ }"
    for http in "${addresses[@]}"; do
        if [[ "$required" == true ]]; then
            probe_url "$http/" 308
        else
            probe_url "$http/" 200
            probe_url "$http/admin/login/" 200
        fi
    done
    sites=$(service_exec caddy printenv ERP_HTTPS_SITES)
    read -ra addresses <<<"${sites//,/ }"
    for https in "${addresses[@]}"; do
        probe_url "$https/" 200
        probe_url "$https/admin/login/" 200
    done
    https="https://localhost:$(service_exec caddy printenv ERP_HTTPS_PORT)"
    probe_url "$https/administracion/auditoria" 200
    probe_url "$https/admin/login/" 200
    probe_url "$https/static/admin/css/base.css" 200
    # OPTIONS no requiere credenciales y evita provocar intentos de acceso denegado.
    curl -q --noproxy '*' -4fsS --max-time 15 --cacert "$cert" -X OPTIONS "$https/api/auth/login/" -o /dev/null
    for route in private media company-documents property-documents system-report public; do
        probe_url "$https/$route/test.pdf" 404
    done
)

diagnose_production() (
    set -euo pipefail
    local service unhealthy=0
    for service in db backend frontend caddy; do
        if ! "${COMPOSE[@]}" ps --format '{{.Health}}' "$service" | grep -qx healthy; then
            report_service "$service"
            unhealthy=1
        else
            echo "$service saludable."
        fi
    done
    (( unhealthy == 0 )) || return 1
    service_exec backend python manage.py check
    service_exec backend python manage.py check --deploy
    service_exec backend python manage.py migrate --check
    service_exec backend python manage.py makemigrations --check --dry-run
    service_exec frontend nginx -t
    service_exec caddy caddy validate --config /etc/caddy/Caddyfile 2>&1 | python3 scripts/deployment/diagnostics.py
    service_exec caddy cmp /data/caddy/pki/authorities/local/root.crt /public/Urbanistica-CA.crt
    verify_access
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
