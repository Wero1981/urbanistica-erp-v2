#!/usr/bin/env bash
# Instalación por usuario para el backend local con entorno virtual.
set -euo pipefail
cd "$(dirname "$0")/../../backend"
test -x .venv/bin/python
test -f manage.py
if [[ "$PWD" == *%* || "$PWD" == *"'"* || "$PWD" == *$'\n'* ]]; then
  echo "Ruta incompatible con cron." >&2
  exit 1
fi
task="*/5 * * * * cd '$PWD' && /usr/bin/flock -n .venv/notifications.lock .venv/bin/python -B manage.py check_notifications >/dev/null"
previous=$(mktemp)
trap 'rm -f "$previous" "$previous.err"' EXIT
if ! LC_ALL=C crontab -l >"$previous" 2>"$previous.err"; then
  grep -q '^no crontab for ' "$previous.err" || { cat "$previous.err" >&2; exit 1; }
fi
if ! grep -Fxq "$task" "$previous"; then
  { cat "$previous"; printf '\n%s\n' "$task"; } | crontab -
fi
crontab -l | grep -Fx "$task"
