#!/usr/bin/env bash

# Urbanistica ERP v2
# Verificacion del entorno de desarrollo

cd "$(dirname "${BASH_SOURCE[0]}")/../.." || exit 1

echo "========================================"
echo " URBANISTICA ERP V2"
echo " Verificacion del entorno"
echo "========================================"

echo
echo "===== SISTEMA OPERATIVO ====="
cat /etc/os-release

echo
echo "===== ARQUITECTURA ====="
uname -m

echo
echo "===== PYTHON ====="
python3 --version

echo
echo "===== PYTHON ENTORNO VIRTUAL ====="

if [ -f backend/.venv/bin/python ]; then
    backend/.venv/bin/python --version
elif [ -f .venv/bin/python ]; then
    .venv/bin/python --version
else
    echo "Entorno virtual no localizado"
fi

echo
echo "===== NODE.JS ====="
node --version

echo
echo "===== NPM ====="
npm --version

echo
echo "===== MYSQL CLIENT ====="
mysql --version

echo
echo "===== DOCKER ====="
docker --version

echo
echo "===== DOCKER COMPOSE ====="
docker compose version

echo
echo "========================================"
echo " Verificacion finalizada"
echo "========================================"
