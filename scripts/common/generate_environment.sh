#!/usr/bin/env bash

# Urbanistica ERP v2
# Generacion de configuracion privada para Docker

set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."

# Validar herramientas necesarias
if ! command -v openssl >/dev/null 2>&1; then
    echo "Error: OpenSSL no esta instalado."
    exit 1
fi

# Validar existencia de la plantilla
if [ ! -f .env.example ]; then
    echo "Error: No existe .env.example."
    exit 1
fi

# Evitar sobrescribir configuraciones existentes
if [ -e .env ] || [ -L .env ]; then
    echo "Error: El archivo .env ya existe."
    echo "No se realizaron modificaciones."
    exit 1
fi

# Verificar que Git ignore el archivo privado
if ! git check-ignore -q .env; then
    echo "Error: Git no ignora el archivo .env."
    exit 1
fi

# Restringir permisos de archivos nuevos
umask 077

# Generar credenciales independientes
DJANGO_KEY=$(openssl rand -hex 48)
DB_PASS=$(openssl rand -hex 32)
ROOT_PASS=$(openssl rand -hex 32)

# Crear archivo privado sin sobrescribir
set -o noclobber

sed \
    -e "s/REPLACE_WITH_YOUR_SECRET_KEY/${DJANGO_KEY}/g" \
    -e "s/REPLACE_WITH_YOUR_DB_PASSWORD/${DB_PASS}/g" \
    -e "s/REPLACE_WITH_YOUR_ROOT_PASSWORD/${ROOT_PASS}/g" \
    .env.example > .env

set +o noclobber

chmod 600 .env

echo "========================================"
echo " URBANISTICA ERP V2"
echo " Configuracion generada correctamente"
echo "========================================"
echo "Archivo: .env"
echo "Permisos: 600"
echo "Credenciales generadas: 3"
echo "Ambiente inicial: production"
echo "No se modifico backend/.env"
