"""Validar el modelo efectivo de Compose sin imprimir su entorno privado."""
import json
import re
import sys
from ipaddress import ip_address, ip_network
from pathlib import Path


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
    validate_sites(services["caddy"], backend)


def host_name(value, field):
    try:
        address = ip_address(value.strip("[]"))
    except ValueError:
        require(len(value) <= 253 and not re.fullmatch(r"[0-9.]+", value)
                and all(re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", label)
                        for label in value.split(".")), field)
        return value
    require(not address.is_unspecified and not address.is_multicast and "%" not in value, field)
    if address.version == 6:
        require(value.startswith("[") and value.endswith("]"), field)
        return f"[{address}]"
    require(value == str(address), field)
    return value


def entries(value, field):
    values = [part.strip().lower() for part in value.split(",")]
    require(all(values) and len(values) == len(set(values)), field + " (vacío o duplicado)")
    return values


def validate_sites(caddy, backend):
    env = caddy["environment"]
    ports = set()
    origins = {}
    hosts = {host_name(item, "DJANGO_ALLOWED_HOSTS")
             for item in entries(backend["DJANGO_ALLOWED_HOSTS"], "DJANGO_ALLOWED_HOSTS")}
    require("127.0.0.1" in hosts, "DJANGO_ALLOWED_HOSTS (salud del backend)")
    for scheme in ("http", "https"):
        key = f"ERP_{scheme.upper()}_SITES"
        port = env[f"ERP_{scheme.upper()}_PORT"]
        require(re.fullmatch(r"[1-9][0-9]{0,4}", port) and int(port) <= 65535
                and port != "9090" and port not in ports, key + " (puerto)")
        ports.add(port)
        sites = {}
        for site in entries(env[key], key):
            match = re.fullmatch(rf"{scheme}://(\[[0-9a-f:.]+\]|[a-z0-9.-]+):{port}", site)
            require(match, key + " (esquema, servidor o puerto)")
            host = host_name(match[1], key)
            require(host in hosts, key + " ausente en DJANGO_ALLOWED_HOSTS")
            require(host not in sites, key + " duplicado")
            sites[host] = f"{scheme}://{host}:{port}"
        require("localhost" in sites, key + " requiere localhost")
        origins[scheme] = sites
        env[key] = ", ".join(sites.values())
    addresses = []
    for host in origins["https"]:
        try:
            addresses.append(str(ip_address(host.strip("[]"))))
        except ValueError:
            continue
    require(len(addresses) <= 1, "use una sola IP por puerto HTTPS para clientes sin SNI y nombres DNS adicionales")
    env["ERP_DEFAULT_SNI"] = addresses[0] if addresses else "localhost"
    published = caddy["ports"]
    require(len(published) == 2 and {str(p["published"]) for p in published} == ports
            and all(str(p["target"]) == str(p["published"]) and p.get("protocol", "tcp") == "tcp"
                    for p in published), "puertos publicados de Caddy")
    require(origins["http"].keys() == origins["https"].keys(), "mismos hosts HTTP y HTTPS")
    require(env["ERP_REDIRECT"] == backend["DJANGO_HTTPS_REQUIRED"], "redirección HTTPS")
    csrf = "DJANGO_CSRF_TRUSTED_ORIGINS"
    trusted = set(entries(backend[csrf], csrf))
    secure = set(origins["https"].values())
    allowed = secure | set(origins["http"].values())
    require((secure if env["ERP_REDIRECT"] == "true" else allowed) <= trusted <= allowed, csrf)
    public = backend.get("ERP_PUBLIC_URL", "")
    require(not public or public.removesuffix("/") in secure, "ERP_PUBLIC_URL")


def main():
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
        caddy = config["services"]["caddy"]
        print(caddy["image"])
        for key, value in caddy["environment"].items():
            if key in ("ERP_HTTP_SITES", "ERP_HTTPS_SITES", "ERP_HTTP_PORT", "ERP_HTTPS_PORT", "ERP_REDIRECT", "ERP_DEFAULT_SNI"):
                print(f"{key}={value}")


if __name__ == "__main__":
    main()
