"""Datos locales de la instalación y certificado público de confianza."""
import hashlib
import os
import platform
import re
import shutil
import ssl
from datetime import datetime, timezone
from pathlib import Path

from django.conf import settings


def deployment():
    if settings.ERP_DEPLOYMENT:
        return settings.ERP_DEPLOYMENT if settings.ERP_DEPLOYMENT in ("windows", "docker", "development") else None
    if platform.system() == "Linux" and Path("/.dockerenv").is_file():
        return "docker"
    if settings.IS_DEVELOPMENT:
        return "development"
    if platform.system() == "Windows":
        return "windows"
    return None


def storage_report(reported, mode):
    root = settings.PRIVATE_ROOT
    result = {
        "directory": str(root),
        "company_directory": str(settings.COMPANY_DOCUMENT_ROOT),
        "property_directory": str(settings.PROPERTY_DOCUMENT_ROOT),
    }
    if mode == "docker" and reported.get("directory"):
        result["host_directory"] = reported["directory"]
    if reported.get("directory") == str(root):
        result["status"] = reported.get("status")
    try:
        if root.is_dir():
            result["writable"] = os.access(root, os.W_OK | os.X_OK)
            total, used, free = shutil.disk_usage(root)
            result.update(total=total, used=used, available=free)
    except OSError:
        pass
    return result


def public_ca():
    try:
        path = settings.ERP_PUBLIC_CA_PATH
        if not path and deployment() == "windows" and settings.SYSTEM_REPORT_PATH:
            report_dir = Path(settings.SYSTEM_REPORT_PATH).parent
            # El servicio de Windows ya tiene lectura sobre el directorio del informe.
            path = report_dir / "Urbanistica-CA.crt"
            if not path.is_file():
                path = report_dir.parent / "Public" / "Urbanistica-CA.crt"
        if not path:
            return None
        source = Path(path)
        if not source.is_file():
            return None
        with source.open("rb") as stream:
            raw = stream.read(65537)
        if len(raw) > 65536:
            return None
        # Aceptar una sola CA. Nunca enviar el archivo original ni datos anexos.
        if raw.startswith(b"-----BEGIN CERTIFICATE-----"):
            if not re.fullmatch(rb"-----BEGIN CERTIFICATE-----[\sA-Za-z0-9+/=]+-----END CERTIFICATE-----\s*", raw):
                return None
            raw = ssl.PEM_cert_to_DER_cert(raw.decode("ascii"))
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        context.load_verify_locations(cadata=raw)
        if context.get_ca_certs(binary_form=True) != [raw]:
            return None
        cert = context.get_ca_certs()[0]
        subject = dict(pair for group in cert["subject"] for pair in group)
        start, end = (ssl.cert_time_to_seconds(cert[key]) for key in ("notBefore", "notAfter"))
        return {
            "authority": subject.get("commonName") or subject.get("organizationName"),
            "valid_from": datetime.fromtimestamp(start, timezone.utc).isoformat(),
            "valid_until": datetime.fromtimestamp(end, timezone.utc).isoformat(),
            "sha256": hashlib.sha256(raw).hexdigest().upper(),
        }, ssl.DER_cert_to_PEM_cert(raw)
    except (OSError, ValueError, OverflowError, KeyError):
        return None
