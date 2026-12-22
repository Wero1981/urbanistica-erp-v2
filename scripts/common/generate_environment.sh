#!/usr/bin/env bash

# Urbanistica ERP v2
# Generacion de configuracion privada por ambiente

set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."

# ============================================================
# SELECCION DEL AMBIENTE
# ============================================================

case "${1:-}" in

    dev)
        ENV_FILE=".env"
        APP_ENV="development"
        DB_NAME="urbanistica_dev"
        DEBUG="True"
        DEMO="true"
        HTTP_PORT="8080"
        ;;

    staging)
        ENV_FILE=".env.staging"
        APP_ENV="staging"
        DB_NAME="urbanistica_demo"
        DEBUG="False"
        DEMO="true"
        HTTP_PORT="8082"
        ;;

    prod)
        ENV_FILE=".env.production"
        APP_ENV="production"
        DB_NAME="urbanistica_erp_v2"
        DEBUG="False"
        DEMO="false"
        HTTP_PORT="8083"
        ;;

    *)
        echo "Uso: $0 {dev|staging|prod}"
        exit 1
        ;;

esac

# ============================================================
# VALIDACIONES
# ============================================================

if ! command -v openssl >/dev/null 2>&1; then
    echo "Error: OpenSSL no esta instalado."
    exit 1
fi

if [ ! -f .env.example ]; then
    echo "Error: No existe .env.example."
    exit 1
fi

# Evitar sobrescribir archivos existentes
if [ -e "$ENV_FILE" ] || [ -L "$ENV_FILE" ]; then
    echo "Error: El archivo $ENV_FILE ya existe."
    echo "No se realizaron modificaciones."
    exit 1
fi

# Verificar que Git ignore el archivo privado
if ! git check-ignore -q "$ENV_FILE"; then
    echo "Error: Git no ignora el archivo $ENV_FILE."
    exit 1
fi

# Verificar los marcadores de credenciales
for placeholder in \
    REPLACE_WITH_YOUR_SECRET_KEY \
    REPLACE_WITH_YOUR_DB_PASSWORD \
    REPLACE_WITH_YOUR_ROOT_PASSWORD
do
    if ! grep -q "$placeholder" .env.example; then
        echo "Error: Falta el marcador $placeholder."
        exit 1
    fi
done

# ============================================================
# GENERACION DE CREDENCIALES
# ============================================================

umask 077

DJANGO_KEY=$(openssl rand -hex 48)
DB_PASS=$(openssl rand -hex 32)
ROOT_PASS=$(openssl rand -hex 32)

# ============================================================
# GENERACION DEL ARCHIVO PRIVADO
# ============================================================

set -o noclobber

sed \
    -e "s/^APP_ENV=.*/APP_ENV=${APP_ENV}/" \
    -e "s/^DEMO_SEED_ENABLED=.*/DEMO_SEED_ENABLED=${DEMO}/" \
    -e "s/^DJANGO_DEBUG=.*/DJANGO_DEBUG=${DEBUG}/" \
    -e "s/^DB_NAME=.*/DB_NAME=${DB_NAME}/" \
    -e "s/^HTTP_PORT=.*/HTTP_PORT=${HTTP_PORT}/" \
    -e "s/REPLACE_WITH_YOUR_SECRET_KEY/${DJANGO_KEY}/g" \
    -e "s/REPLACE_WITH_YOUR_DB_PASSWORD/${DB_PASS}/g" \
    -e "s/REPLACE_WITH_YOUR_ROOT_PASSWORD/${ROOT_PASS}/g" \
    .env.example > "$ENV_FILE"

set +o noclobber

chmod 600 "$ENV_FILE"

# ============================================================
# RESULTADO
# ============================================================

echo "========================================"
echo " URBANISTICA ERP V2"
echo " Configuracion generada correctamente"
echo "========================================"
echo "Archivo: $ENV_FILE"
echo "Ambiente: $APP_ENV"
echo "Base de datos: $DB_NAME"
echo "Puerto HTTP: $HTTP_PORT"
echo "Debug: $DEBUG"
echo "Datos demo permitidos: $DEMO"
echo "Permisos: 600"
echo "Credenciales generadas: 3"
echo "No se modifico backend/.env"
