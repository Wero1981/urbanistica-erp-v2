"""Validar el modelo efectivo de Compose sin imprimir su entorno privado."""
import json
import re
import sys
from ipaddress import ip_address, ip_network
from pathlib import Path
from urllib.parse import urlsplit


def require(condition, field):
    if not condition:
        raise SystemExit(f"Configuración incorrecta: {field}")


def validate_production(config, backend, db):
    # Validar también los valores originales que Compose fija en el override.
    source = Path(".env.production").read_text()
    for key, expected in {"APP_ENV": "production", "DB_NAME": "urbanistica_erp_v2", "DB_HOST": "db",
                          "DJANGO_DEBUG": "false", "DEMO_SEED_ENABLED": "false"}.items():
        values = re.findall(rf"^\s*{key}\s*=\s*(.*)$", source, re.M)
        require(len(values) == 1 and values[0].strip().strip("\"'") == expected, key)
    for secret, length in [(backend["DJANGO_SECRET_KEY"], 50), (db["MARIADB_PASSWORD"], 12),
                           (db["MARIADB_ROOT_PASSWORD"], 12)]:
        require(len(secret.strip()) >= length and not secret.startswith(("REPLACE_", "django-insecure-"))
                and len(set(secret)) >= 6, "secretos incompletos o débiles")
    require(len({backend["DJANGO_SECRET_KEY"], db["MARIADB_PASSWORD"], db["MARIADB_ROOT_PASSWORD"]}) == 3,
            "usar secretos distintos")
    require(backend["DB_USER"].lower() != "root", "usuario de aplicación")
    services = config["services"]
    networks = {"backend": {"proxy", "internal"}, "db": {"internal"},
                "frontend": {"web"}, "caddy": {"web", "proxy"}}
    require(services.keys() == networks.keys(), "servicios")
    for name, expected in networks.items():
        require(set(services[name]["networks"]) == expected, name)
        require(name == "caddy" or not services[name].get("ports"), "puertos publicados")
    for name in ("proxy", "internal"):
        require(config["networks"][name]["internal"], name)
    for name, volume in config["volumes"].items():
        require(volume["name"] == "urbanistica_prod_" + name, name)
    proxy = services["caddy"]["networks"]["proxy"]["ipv4_address"]
    subnet = ip_network(config["networks"]["proxy"]["ipam"]["config"][0]["subnet"])
    application = services["backend"]["networks"]["proxy"]["ipv4_address"]
    require(application != proxy and subnet.version == 4, "direcciones de backend y Caddy")
    for address in (application, proxy):
        require(ip_address(address) in subnet and subnet.network_address + 1 < ip_address(address)
                < subnet.broadcast_address, "direcciones reservadas de proxy")
    require(backend["ERP_TRUSTED_PROXIES"] == proxy + "/32"
            and backend["FORWARDED_ALLOW_IPS"] == proxy, "proxy")
    require(backend["DJANGO_HTTPS_ENABLED"] == backend["DJANGO_TRUST_PROXY"] == "true"
            and backend["DJANGO_HTTPS_REQUIRED"] in ("true", "false"), "HTTPS y proxy")
    hosts = {host.strip() for host in backend["DJANGO_ALLOWED_HOSTS"].split(",")}
    require("*" not in hosts and "127.0.0.1" in hosts, "DJANGO_ALLOWED_HOSTS")
    env = services["caddy"]["environment"]
    require(env["ERP_HTTP_PORT"] != env["ERP_HTTPS_PORT"], "puertos distintos")
    origins = {}
    for scheme in ("http", "https"):
        port = int(env[f"ERP_{scheme.upper()}_PORT"])
        sites = env[f"ERP_{scheme.upper()}_SITES"].split(",")
        origins[scheme] = {site.strip() for site in sites}
        for site in origins[scheme]:
            require(re.fullmatch(rf"{scheme}://[a-zA-Z0-9.-]+:{port}", site)
                    and urlsplit(site).hostname in hosts, f"sitio {scheme}")
        require(f"{scheme}://localhost:{port}" in origins[scheme], "localhost para diagnóstico")
    require({urlsplit(url).hostname for url in origins["http"]} ==
            {urlsplit(url).hostname for url in origins["https"]}, "mismos hosts HTTP y HTTPS")
    if backend.get("ERP_PUBLIC_URL"):
        require(backend["ERP_PUBLIC_URL"].rstrip("/") in origins["https"], "ERP_PUBLIC_URL")


project, environment, database, debug, demo = sys.argv[1:]
config = json.load(sys.stdin)
backend = config["services"]["backend"]["environment"]
db = config["services"]["db"]["environment"]
require(config["name"] == project, "proyecto")
require(backend["APP_ENV"] == environment, "ambiente")
require(backend["DB_NAME"] == db["MARIADB_DATABASE"] == database, "base de datos")
require(backend["DJANGO_DEBUG"].lower() == debug, "debug")
require(backend["DEMO_SEED_ENABLED"].lower() == demo, "demo")
require(backend["DB_USER"] == db["MARIADB_USER"] and backend["DB_PASSWORD"] == db["MARIADB_PASSWORD"],
        "credenciales MariaDB")
if environment == "production":
    validate_production(config, backend, db)
print("Configuración del ambiente validada.")
