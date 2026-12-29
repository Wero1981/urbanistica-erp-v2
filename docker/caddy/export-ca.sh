#!/bin/sh
set -eu
source=/data/caddy/pki/authorities/local/root.crt
target=/public/Urbanistica-CA.crt
[ -s "$source" ] && [ ! -L "$source" ] || { echo "CA pública no disponible" >&2; exit 1; }
# Rechazar archivos concatenados y cualquier contenido ajeno al certificado.
awk '
/^-----BEGIN CERTIFICATE-----$/ && NR == 1 {inside=1; next}
/^-----END CERTIFICATE-----$/ && inside {inside=0; done=1; next}
!inside || !/^[A-Za-z0-9+\/=]+$/ {exit 1}
END {if (!done) exit 1}
' "$source"
if [ ! -L "$target" ] && cmp -s "$source" "$target"; then
    chmod 644 "$target"
    exit 0
fi
tmp=$(mktemp /public/.ca.XXXXXX)
trap 'rm -f "$tmp"' EXIT
cp "$source" "$tmp"
chmod 644 "$tmp"
mv -f "$tmp" "$target"
echo "CA pública exportada."
