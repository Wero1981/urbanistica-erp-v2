"""Prueba optativa con Docker local, imágenes preparadas y pexpect. Conserva los volúmenes."""
import os
import ipaddress
import secrets
import shutil
import socket
import subprocess
import tempfile
import sys
from pathlib import Path

import pexpect

clean = "--clean" in sys.argv
root = Path(__file__).resolve().parents[3]
project = "urbtest_" + secrets.token_hex(5)
work = Path(tempfile.mkdtemp(prefix=project))
print("Proyecto aislado", project, work, flush=True)
for path in ("scripts/deployment", "docker", "frontend/nginx"):
    shutil.copytree(root / path, work / path)
for path in ("compose.yaml", "compose.prod.yaml"):
    shutil.copy(root / path, work)
(work / "backend").mkdir()
os.chdir(work)
for file in ("scripts/deployment/compose.sh", "scripts/deployment/validate.py", "compose.prod.yaml"):
    path = Path(file)
    path.write_text(path.read_text().replace("urbanistica_prod", project))
ip = socket.gethostbyname("localhost")
path = Path("compose.prod.yaml")
path.write_text(path.read_text().replace('- "${PRODUCTION_', f'- "{ip}:${{PRODUCTION_'))
ports = [socket.socket(), socket.socket()]
for sock in ports:
    sock.bind((ip, 0))
    sock.listen()
http, https = [s.getsockname()[1] for s in ports]
ports[1].close()
hosts = ["localhost", ip, "erp.test"]
values = dict(line.split("=", 1) for line in (root / ".env.production.example").read_text().splitlines()
              if line and not line.startswith("#"))
# Usar una subred de prueba distinta de la plantilla de producción.
network = ipaddress.ip_network(values["ERP_PROXY_SUBNET"])
network = ipaddress.ip_network((int(network.network_address) + secrets.randbelow(250) * 16 + 16, 28))
values.update(ERP_PROXY_SUBNET=str(network), ERP_PROXY_IP=str(network[2]), ERP_BACKEND_IP=str(network[3]))
for key in ("DB_PASSWORD", "MARIADB_ROOT_PASSWORD", "DJANGO_SECRET_KEY"):
    values[key] = secrets.token_hex(32)
values.update(PRODUCTION_HTTP_PORT=http, PRODUCTION_HTTPS_PORT=https,
              DJANGO_ALLOWED_HOSTS=",".join(hosts), ERP_PUBLIC_URL=f"https://erp.test:{https}")
for scheme, port in (("http", http), ("https", https)):
    values[f"ERP_{scheme.upper()}_SITES"] = ",".join(f"{scheme}://{h}:{port}" for h in hosts)
values["DJANGO_CSRF_TRUSTED_ORIGINS"] = values["ERP_HTTP_SITES"] + "," + values["ERP_HTTPS_SITES"]
os.umask(0o077)
Path(".env.production").write_text("".join(f"{k}={v}\n" for k, v in values.items()))
# DNS de prueba exclusivo de curl. Mantiene la comprobación TLS de erp.test.
curl = Path("curl")
curl.write_text(f'#!/bin/sh\nexec /usr/bin/curl --resolve erp.test:{http}:{ip} --resolve erp.test:{https}:{ip} "$@"\n')
curl.chmod(0o700)
os.environ["PATH"] = str(work) + ":" + os.environ["PATH"]
command = ["bash", "scripts/deployment/compose.sh", "prod"]
docker = ["docker", "--context", "default"]
compose = docker + ["compose", "-p", project, "--env-file", ".env.production", "-f", "compose.yaml",
                    "-f", "compose.prod.yaml"]


def run(action, success=True):
    result = subprocess.run(command + [action], input="PRODUCCION\n", text=True, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT)
    print(action, result.returncode, flush=True)
    if (result.returncode == 0) != success:
        print(result.stdout[-1500:])
        raise AssertionError(action)
    return result.stdout


def identity():
    db = subprocess.check_output(compose + ["ps", "-q", "db"])
    user = subprocess.check_output(compose + ["exec", "-T", "backend", "python", "manage.py", "shell",
        "-v", "0", "-c", "from apps.accounts.models import User; from apps.system_settings.models import Installation; "
        "print(Installation.objects.get(pk=1).installation_id, list(User.objects.values_list('pk','username','date_joined')))"])
    assert b"urbcheck" in user and db.strip()
    return db, user


def ca():
    return subprocess.check_output(compose + ["exec", "-T", "backend", "cat", "/app/public/Urbanistica-CA.crt"])


def initialize():
    child = pexpect.spawn(command[0], command[1:] + ["init"], encoding="utf8", timeout=1200, echo=False)
    password = secrets.token_urlsafe(24)
    for prompt, answer in zip(("PRODUCCION", "Nombre de instalación", "Nombre del administrador", "Apellidos",
                               "Usuario:", "Correo:", "Contraseña del administrador", "Confirme la contraseña"),
                              ("PRODUCCION", "Prueba", "Ana", "Test", "urbcheck", "check@example.test", password, password)):
        if child.expect_exact([prompt, pexpect.EOF]) != 0:
            raise AssertionError(child.before[-1200:])
        child.sendline(answer)
    child.expect(pexpect.EOF, timeout=1200)
    child.close()
    print(child.before[-1000:], flush=True)
    if clean:
        assert child.exitstatus == 0
    else:
        assert child.exitstatus == 1 and "caddy estado" in child.before


try:
    config = Path("docker/caddy/Caddyfile")
    original = config.read_text()
    config.write_text(original + "\n:8888 {\n invalid_directive\n}\n")
    assert "Falló la validación" in run("config", False)
    run("init", False)
    assert not subprocess.check_output(compose + ["ps", "-aq"]).strip()
    config.write_text(original)
    assert "Caddyfile validado" in run("config")
    if clean:
        ports[0].close()
    initialize()
    if clean:
        print("Instalación limpia verificada", flush=True)
        sys.exit(0)
    first = identity()
    ports[0].close()
    run("up")
    before = ca()
    assert before and first == identity()
    subprocess.run(compose + ["ps", "caddy"], check=True)
    run("doctor")
    subprocess.run(compose + ["stop", "caddy"], check=True)
    assert "caddy estado" in run("doctor", False)
    subprocess.run(compose + ["rm", "-f", "caddy"], check=True)
    run("up")
    assert "administrador existentes" in run("init")
    assert identity() == first and ca() == before
    print("Recuperación e idempotencia verificadas", flush=True)
finally:
    subprocess.run(compose + ["down"], check=True)
