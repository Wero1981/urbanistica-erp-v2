"""Clasificar registros sin reenviar texto libre ni valores del entorno."""
import re
import sys
from collections import deque

patterns = {
    r"site addresses cannot contain a comma": "Separación inválida de sitios Caddy",
    r"adapting config|parsing caddyfile|unrecognized directive": "Sintaxis inválida de Caddyfile",
    r"permission denied|read-only file system": "Revise permisos de archivos y volúmenes",
    r"access denied for user": "MariaDB rechazó las credenciales",
    r"address already in use|port is already allocated|failed to bind": "Puerto o dirección en uso",
    r"no space left": "Disco sin espacio",
    r"connection refused": "Conexión rechazada",
    r"no such host|could not resolve": "Fallo de resolución DNS",
    r"certificate (?:expired|error)|x509:": "Revise el certificado, el reloj y la CA",
    r"out of memory|oomkill": "Memoria insuficiente",
    r"no such image|pull access denied": "Imagen ausente o inaccesible",
    r"unhealthy|healthcheck failed": "Falló el control de salud",
    r"overlap": "Conflicto de subredes",
    r"timeout|timed out": "Tiempo de espera agotado",
    r"error|fatal|panic|exception": "Error sin clasificación",
}
events = deque(maxlen=6)
for line in sys.stdin:
    for pattern, message in patterns.items():
        if re.search(pattern, line, re.I):
            location = re.search(r"Caddyfile:(\d{1,5})\b", line)
            timestamp = re.search(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d", line)
            event = (timestamp[0] + " " if timestamp else "") + message + (f" (Caddyfile línea {location[1]})" if location else "")
            if not events or events[-1] != event:
                events.append(event)
            break
for event in events:
    print("Registro:", event)
