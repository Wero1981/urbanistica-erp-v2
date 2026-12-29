"""Datos de la instalación y del informe público del anfitrión."""
import json
import re
from ipaddress import IPv4Address, IPv4Network
from pathlib import Path
from urllib.parse import urlsplit

from django.conf import settings
from rest_framework import serializers as s

from .deployment import deployment, public_ca, storage_report


class PublicFields(s.Serializer):
    def get_fields(self):
        fields = super().get_fields()
        for field in fields.values():
            field.required = False
            field.allow_null = True
        return fields


class Network(PublicFields):
    hostname = s.CharField(max_length=63)
    host_os = s.CharField(max_length=128)
    dns = s.CharField(max_length=253)
    ip = s.IPAddressField(protocol="ipv4")
    previous_ip = s.IPAddressField(protocol="ipv4")
    assignment = s.ChoiceField(["static", "dhcp"])
    port = s.IntegerField(min_value=1, max_value=65535)
    protocol = s.ChoiceField(["http", "https"])
    changed_at = s.DateTimeField()
    dns_ok = s.BooleanField()
    certificate_ok = s.BooleanField()
    alternative_certificate_ok = s.BooleanField()
    services_ok = s.BooleanField()
    autostart = s.BooleanField()
    primary_available = s.BooleanField()
    alternative_available = s.BooleanField()
    host_lan_verified = s.BooleanField()


class Storage(PublicFields):
    directory = s.CharField(max_length=1024)
    total = s.IntegerField(min_value=1)
    used = s.IntegerField(min_value=0)
    available = s.IntegerField(min_value=0)
    status = s.CharField(max_length=80)
    writable = s.BooleanField()


class Release(PublicFields):
    version = s.CharField(max_length=64)
    installed_at = s.DateTimeField()
    status = s.CharField(max_length=80)


class Updates(PublicFields):
    available_version = s.CharField(max_length=64)
    channel = s.CharField(max_length=40)
    checked_at = s.DateTimeField()
    status = s.CharField(max_length=80)
    notes = s.CharField(max_length=8000)
    history = Release(many=True)
    progress = s.IntegerField(min_value=0, max_value=100)


class Device(PublicFields):
    name = s.CharField(max_length=120)
    agent_version = s.CharField(max_length=64)
    printers = s.ListField(child=s.CharField(max_length=256))
    default_printer = s.CharField(max_length=256)
    connected = s.BooleanField()
    last_seen = s.DateTimeField()


class Report(PublicFields):
    version = s.CharField(max_length=64)
    installed_at = s.DateTimeField()
    status = s.CharField(max_length=80)
    network = Network()
    storage = Storage()
    updates = Updates()
    devices = Device(many=True)


def read_report(installation):
    if not settings.SYSTEM_REPORT_PATH:
        return {}
    try:
        with Path(settings.SYSTEM_REPORT_PATH).open("rb") as source:
            content = source.read(1048577)
            if len(content) > 1048576:
                return {}
            raw = json.loads(content)
        if not isinstance(raw, dict) or raw.get("installation_id") != str(installation.installation_id):
            return {}
        report = Report(data=raw)
        return report.data if report.is_valid() else {}
    except (ValueError, OSError, RecursionError, OverflowError):
        return {}


def valid_host(host):
    labels = host.lower().split(".")
    return (labels[-1] not in ("localhost", "internal", "docker", "localdomain")
            and labels[0] not in ("localhost", "docker")
            and re.search("[a-z]", labels[-1])
            and not re.fullmatch("0x[0-9a-f]+", labels[-1])
            and all(re.fullmatch("[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?", part) for part in labels))


def access_urls(network):
    protocol, port = network.get("protocol"), network.get("port")
    host = network.get("dns") or network.get("hostname")
    ip = network.get("ip")

    def url(address):
        if protocol and port and address:
            suffix = "" if (protocol, port) in (("http", 80), ("https", 443)) else f":{port}"
            return f"{protocol}://{address}{suffix}/"

    # El rango privado por sí solo no distingue un adaptador físico de una red Docker.
    lan = network.get("host_lan_verified") and ip and any(
        IPv4Address(ip) in IPv4Network(block)
        for block in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")
    )
    return {"primary_url": url(host if host and valid_host(host) else None),
            "alternative_url": url(ip if lan else None)}


def configured_network():
    # Solo orígenes explícitos, sin credenciales ni parámetros en enlaces o QR.
    try:
        url = urlsplit(settings.ERP_PUBLIC_URL)
        host = url.hostname
        if (url.scheme not in ("http", "https") or not host or len(host) > 253
                or url.username is not None or url.query or url.fragment or url.path not in ("", "/")
                or url.port == 0 or not host.isascii()):
            return {}
        port = url.port or (443 if url.scheme == "https" else 80)
        if valid_host(host):
            return {"dns": host, "protocol": url.scheme, "port": port}
        ip = IPv4Address(host)
        if not (ip.is_loopback or ip.is_unspecified or ip.is_multicast or ip.is_link_local):
            return {"ip": host, "protocol": url.scheme, "port": port,
                    "primary_url": f"{url.scheme}://{url.netloc}/"}
    except ValueError:
        pass
    return {}


def system_report(installation):
    data = read_report(installation)
    network = data.get("network") or {}
    mode = deployment()
    configured = configured_network()
    if configured:
        # Las comprobaciones del informe solo corresponden a sus direcciones originales.
        network = {**{k: network[k] for k in ("hostname", "host_os", "autostart") if k in network}, **configured}
    urls = access_urls(network)
    if configured.get("primary_url"):
        urls["primary_url"] = configured["primary_url"]
    ca = public_ca()
    for key in ("dns", "hostname"):
        if network.get(key) and not valid_host(network[key]):
            network[key] = None
    return {
        "general": {"installation_id": str(installation.installation_id), "name": installation.name or None,
                    "environment": settings.APP_ENV, "deployment": mode,
                    "version": settings.ERP_VERSION or data.get("version"),
                    "installed_at": data.get("installed_at"), "status": data.get("status")},
        "network": {**network, **urls},
        "certificate": ca[0] if ca else None,
        "storage": storage_report(data.get("storage") or {}, mode),
        "updates": data.get("updates") or {},
        "devices": data.get("devices"),
    }
