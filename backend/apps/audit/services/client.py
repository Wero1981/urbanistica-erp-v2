"""Origen de la petición y datos del dispositivo sin almacenar cabeceras libres."""
from ipaddress import ip_address, ip_network

from django.conf import settings


def _address(value):
    if "%" in value:
        raise ValueError
    address = ip_address(value.strip())
    return getattr(address, "ipv4_mapped", None) or address


def client_ip(request):
    meta = getattr(request, "META", {})
    try:
        peer = _address(meta.get("REMOTE_ADDR") or "")
    except ValueError:
        return None
    try:
        proxies = [ip_network(value) for value in settings.TRUSTED_PROXIES]
        current = peer
        # Recorrer desde el proxy inmediato y detenerse en el primer salto no confiable.
        for hop in reversed(meta.get("HTTP_X_FORWARDED_FOR", "").split(",")):
            if not any(current in network for network in proxies):
                break
            current = _address(hop)
        return str(current)
    except ValueError:
        return str(peer)


def device_info(request):
    agent = getattr(request, "META", {}).get("HTTP_USER_AGENT", "")
    systems = (("Android", "Android"), ("iPhone", "iOS"), ("iPad", "iPadOS"),
               ("Windows", "Windows"), ("CrOS", "ChromeOS"), ("Macintosh", "macOS"), ("Linux", "Linux"))
    browsers = (("Edg/", "Edge"), ("EdgA/", "Edge"), ("EdgiOS/", "Edge"), ("OPR/", "Opera"),
                ("Firefox/", "Firefox"), ("FxiOS/", "Firefox"), ("CriOS/", "Chrome"),
                ("Chrome/", "Chrome"), ("Safari/", "Safari"))
    return tuple(next((name for marker, name in options if marker in agent), "") for options in (systems, browsers))
