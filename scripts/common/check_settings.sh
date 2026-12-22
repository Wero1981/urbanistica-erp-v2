#!/usr/bin/env bash

set -euo pipefail

# Ubicarse en la raiz del proyecto.
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

PROJECT_ROOT="$(pwd)"

# Utilizar el entorno virtual local si existe.
if [[ -x "$PROJECT_ROOT/backend/.venv/bin/python" ]]; then
    PYTHON="$PROJECT_ROOT/backend/.venv/bin/python"
elif [[ -x "$PROJECT_ROOT/.venv/bin/python" ]]; then
    PYTHON="$PROJECT_ROOT/.venv/bin/python"
else
    PYTHON="${PYTHON_BIN:-python3}"
fi

cd backend

check_environment() {

    local environment="$1"
    local expected_debug="$2"
    local expected_demo="$3"

    echo
    echo "========================================="
    echo "AMBIENTE: $environment"
    echo "========================================="

    APP_ENV="$environment" \
    DJANGO_DEBUG=true \
    DEMO_SEED_ENABLED=true \
    DJANGO_HTTPS_ENABLED=false \
    DJANGO_TRUST_PROXY=false \
    EXPECTED_DEBUG="$expected_debug" \
    EXPECTED_DEMO="$expected_demo" \
    "$PYTHON" - <<'PYTHON_CODE'
import os

os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"

from django.conf import settings

expected_debug = os.environ["EXPECTED_DEBUG"] == "true"
expected_demo = os.environ["EXPECTED_DEMO"] == "true"

print("APP_ENV:", settings.APP_ENV)
print("DEBUG:", settings.DEBUG)
print("DEMO_SEED_ENABLED:", settings.DEMO_SEED_ENABLED)

assert settings.DEBUG == expected_debug, "DEBUG incorrecto"
assert settings.DEMO_SEED_ENABLED == expected_demo, "DEMO incorrecto"

print("RESULTADO: OK")
PYTHON_CODE

}

check_environment development true true
check_environment staging false true
check_environment production false false

echo
echo "========================================="
echo "TODAS LAS VALIDACIONES CORRECTAS"
echo "========================================="
