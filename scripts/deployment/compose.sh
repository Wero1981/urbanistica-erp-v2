#!/usr/bin/env bash

# Urbanistica ERP v2
# Administrador de ambientes Docker Compose

set +x
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."

# ============================================================
# PARAMETROS
# ============================================================

ENVIRONMENT="${1:-}"
ACTION="${2:-}"

# ============================================================
# SELECCION DEL AMBIENTE
# ============================================================

case "$ENVIRONMENT" in

    dev)
        ENV_FILE=".env"
        COMPOSE_FILE="compose.dev.yaml"
        PROJECT_NAME="urbanistica_dev"
        EXPECTED_ENV="development"
        EXPECTED_DB="urbanistica_dev"
        EXPECTED_DEBUG="true"
        EXPECTED_DEMO="true"
        ;;

    staging)
        ENV_FILE=".env.staging"
        COMPOSE_FILE="compose.staging.yaml"
        PROJECT_NAME="urbanistica_staging"
        EXPECTED_ENV="staging"
        EXPECTED_DB="urbanistica_demo"
        EXPECTED_DEBUG="false"
        EXPECTED_DEMO="true"
        ;;

    prod)
        ENV_FILE=".env.production"
        COMPOSE_FILE="compose.prod.yaml"
        PROJECT_NAME="urbanistica_prod"
        EXPECTED_ENV="production"
        EXPECTED_DB="urbanistica_erp_v2"
        EXPECTED_DEBUG="false"
        EXPECTED_DEMO="false"
        ;;

    *)
        echo "Uso: $0 {dev|staging|prod} ACCION"
        exit 1
        ;;

esac

# ============================================================
# VALIDAR ACCION
# ============================================================

case "$ACTION" in

    init|doctor)
        [[ "$ENVIRONMENT" == prod ]] || { echo "Acción exclusiva de producción."; exit 1; }
        ;;
    config|build|up|status|logs|stop|restart|down)
        ;;

    *)
        echo "Acciones disponibles:"
        echo "  init | doctor (prod)"
        echo "  config"
        echo "  build"
        echo "  up"
        echo "  status"
        echo "  logs"
        echo "  stop"
        echo "  restart"
        echo "  down"
        exit 1
        ;;

esac

# ============================================================
# VALIDACIONES INICIALES
# ============================================================

if [ "$#" -ne 2 ]; then
    echo "Error: Se requieren exactamente dos argumentos."
    exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
    echo "Error: Docker no esta instalado."
    exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
    echo "Error: Docker Compose no esta disponible."
    exit 1
fi

for FILE in "$ENV_FILE" compose.yaml "$COMPOSE_FILE"; do
    if [ ! -f "$FILE" ]; then
        echo "Error: No existe $FILE."
        exit 1
    fi
done

if [ -L "$ENV_FILE" ]; then
    echo "Error: El archivo privado es un enlace simbolico."
    exit 1
fi

if [ "$(stat -c '%a' "$ENV_FILE")" != "600" ]; then
    echo "Error: $ENV_FILE debe tener permisos 600."
    exit 1
fi

# ============================================================
# EVITAR VARIABLES HEREDADAS DE LA TERMINAL
# ============================================================

CLEAN=(env -i "PATH=$PATH" "HOME=$HOME")
DOCKER=("${CLEAN[@]}" docker --context default)
COMPOSE_ARGS=(
    docker --context default compose
    --project-name "$PROJECT_NAME"
    --env-file "$ENV_FILE"
    -f compose.yaml
    -f "$COMPOSE_FILE"
)

# ============================================================
# VALIDAR CONFIGURACION
# ============================================================

COMPOSE=("${CLEAN[@]}" "${COMPOSE_ARGS[@]}")
model=$("${COMPOSE[@]}" config --format json 2>/dev/null) || {
    echo "Compose rechazó la configuración. Revise variables obligatorias, puertos y sintaxis de $ENV_FILE."
    exit 1
}
validated=$(python3 scripts/deployment/validate.py "$PROJECT_NAME" "$EXPECTED_ENV" "$EXPECTED_DB" \
    "$EXPECTED_DEBUG" "$EXPECTED_DEMO" <<<"$model")
unset model
if [[ "$ENVIRONMENT" == prod ]]; then
    source scripts/deployment/production.sh
    mapfile -t settings <<<"$validated"
    caddy_image=${settings[0]}
    caddy_env=()
    overrides=()
    for setting in "${settings[@]:1}"; do
        caddy_env+=(-e "$setting")
        case "$setting" in
            ERP_HTTP_SITES=*|ERP_HTTPS_SITES=*|ERP_DEFAULT_SNI=*) overrides+=("$setting") ;;
        esac
    done
    COMPOSE=("${CLEAN[@]}" "${overrides[@]}" "${COMPOSE_ARGS[@]}")
fi

# ============================================================
# INFORMACION DEL AMBIENTE
# ============================================================

echo "========================================"
echo " URBANISTICA ERP V2"
echo "========================================"
echo "Ambiente: $EXPECTED_ENV"
echo "Proyecto: $PROJECT_NAME"
echo "Base de datos: $EXPECTED_DB"
echo "Archivo: $ENV_FILE"
echo "Accion: $ACTION"
echo "========================================"

# ============================================================
# PROTECCION DE PRODUCCION
# ============================================================

if [ "$ENVIRONMENT" = "prod" ]; then

    case "$ACTION" in

        build|up|init|stop|restart|down)

            read -r -p "Escribe PRODUCCION para continuar: " CONFIRM

            if [ "$CONFIRM" != "PRODUCCION" ]; then
                echo "Operacion cancelada."
                exit 1
            fi
            ;;

    esac

fi

# ============================================================
# EJECUCION
# ============================================================

case "$ACTION" in

    init|doctor)
        if [[ "$ACTION" == init ]]; then initialize_production; else diagnose_production; fi
        ;;
    config)
        echo "Modelo de Compose y variables validados."
        if [[ "$ENVIRONMENT" == prod ]]; then validate_caddy config; fi
        ;;

    build)
        "${COMPOSE[@]}" build
        ;;

    up)
        if [[ "$ENVIRONMENT" == prod ]]; then
            start_production
        else
            "${COMPOSE[@]}" up -d --wait
        fi
        ;;

    status)
        "${COMPOSE[@]}" ps -a
        ;;

    logs)
        if [[ "$ENVIRONMENT" == prod ]]; then
            for service in db backend frontend caddy; do
                echo "$service"
                "${COMPOSE[@]}" logs --timestamps --tail=100 "$service" 2>&1 | python3 scripts/deployment/diagnostics.py
            done
        else
            "${COMPOSE[@]}" logs --tail=100
        fi
        ;;

    stop)
        "${COMPOSE[@]}" stop
        ;;

    restart)
        if [[ "$ENVIRONMENT" == prod ]]; then validate_caddy restart; fi
        "${COMPOSE[@]}" restart
        if [[ "$ENVIRONMENT" == prod ]]; then
            "${COMPOSE[@]}" up -d --no-recreate --wait
        fi
        ;;

    down)
        "${COMPOSE[@]}" down
        ;;

esac
