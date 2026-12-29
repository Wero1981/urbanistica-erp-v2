import hashlib
import json
import ssl
from pathlib import Path
from tempfile import TemporaryDirectory

from rest_framework.test import APITestCase

from apps.accounts.models import Role, User
from apps.audit.models import AuditLog
from .models import Installation
from .report import access_urls


class SettingsTests(APITestCase):
    url = "/api/system-settings/"

    def login(self, role):
        user = User.objects.create(username=role, email=f"{role}@example.org", role=Role.objects.create(code=role))
        self.client.force_authenticate(user)

    def test_permissions(self):
        self.assertIn(self.client.get(self.url).status_code, (401, 403))
        for role in (Role.CONSULTA, Role.CAPTURISTA):
            self.login(role)
            self.assertEqual(self.client.get(self.url).status_code, 403)
            self.assertEqual(self.client.get(self.url + "?download=ca").status_code, 403)
            self.assertEqual(self.client.patch(self.url, {"name": "Cambio"}).status_code, 403)

    def test_global_change(self):
        self.login(Role.ADMINISTRADOR)
        initial = self.client.get(self.url).json()["general"]
        for invalid in ({"name": 1}, {"name": "  "}, {"name": "ERP", "version": "1"}):
            self.assertEqual(self.client.patch(self.url, invalid, format="json").status_code, 400)
        for _ in range(2):
            response = self.client.patch(self.url, {"name": " Centro "}, format="json", HTTP_X_COMPANY_ID="999")
            self.assertEqual(response.status_code, 200)
        result = self.client.get(self.url).json()["general"]
        self.assertEqual(result, {**initial, "name": "Centro"})
        event = AuditLog.objects.get(model_name="system_settings.installation")
        self.assertIsNone(event.company_id)
        self.assertEqual(event.new_values, {"name": "Centro"})

    def test_report(self):
        self.login(Role.ADMINISTRADOR)
        with TemporaryDirectory() as directory, self.settings(
            SYSTEM_REPORT_PATH=Path(directory) / "Informe de instalación.json"
        ):
            source = Path(directory) / "Informe de instalación.json"
            self.assertIsNone(self.client.get(self.url).json()["network"]["primary_url"])
            report = {"installation_id": str(Installation.objects.get().installation_id),
                       "network": {"hostname": "erp", "protocol": "https", "port": 443,
                                   "ip": "192.168.1.5", "host_lan_verified": True, "secret": "hidden"},
                       "devices": [{"name": "PC", "token": "hidden"}]}
            source.write_text(json.dumps(report), encoding="utf-8")
            response = self.client.get(self.url)
            self.assertNotIn(b"hidden", response.content)
            network = response.json()["network"]
            self.assertEqual(network["primary_url"], "https://erp/")
            self.assertEqual(network["alternative_url"], "https://192.168.1.5/")
            report["installation_id"] = "otra-instalacion"
            for value in (json.dumps(report), "{"):
                source.write_text(value, encoding="utf-8")
                self.assertIsNone(self.client.get(self.url).json()["network"]["primary_url"])

    def test_unsafe_hosts(self):
        for host in ("localhost", "127.0.0.1", "host.docker.internal", "user@erp", "erp/path"):
            urls = access_urls(dict(hostname=host, port=80, protocol="http", ip="172.18.0.2"))
            self.assertFalse(any(urls.values()))

    def test_deployments(self):
        self.login(Role.ADMINISTRADOR)
        with TemporaryDirectory() as directory, self.settings(
            PRIVATE_ROOT=Path(directory), ERP_DEPLOYMENT="docker", ERP_VERSION="2.1",
            ERP_PUBLIC_URL="https://erp.example.org:8443", SYSTEM_REPORT_PATH=Path(directory) / "installation.json",
        ):
            (Path(directory) / "installation.json").write_text(json.dumps({
                "installation_id": str(Installation.objects.get().installation_id),
                "storage": {"directory": "/srv/erp", "available": 1},
            }), encoding="utf-8")
            result = self.client.get(self.url).json()
            self.assertEqual(result["storage"]["host_directory"], "/srv/erp")
            self.assertEqual(result["general"]["deployment"], "docker")
            self.assertEqual(result["general"]["version"], "2.1")
            self.assertEqual(result["network"]["primary_url"], "https://erp.example.org:8443/")
            self.assertEqual(result["storage"]["directory"], directory)
            self.assertGreaterEqual(result["storage"]["available"], 0)
            with self.settings(ERP_DEPLOYMENT="development", ERP_PUBLIC_URL="https://user:secret@erp/"):
                result = self.client.get(self.url).json()
                self.assertEqual(result["general"]["deployment"], "development")
                self.assertIsNone(result["network"]["primary_url"])

    def test_public_ca(self):
        self.login(Role.ADMINISTRADOR)
        with TemporaryDirectory() as directory, self.settings(
            ERP_DEPLOYMENT="windows", ERP_PUBLIC_CA_PATH="", SYSTEM_REPORT_PATH=Path(directory) / "installation.json",
        ):
            path = Path(directory) / "Urbanistica-CA.crt"
            url = self.url + "?download=ca"
            self.assertEqual(self.client.get(url).status_code, 404)
            path.write_text(TEST_CA, encoding="ascii")
            metadata = self.client.get(self.url).json()["certificate"]
            self.assertEqual(metadata["authority"], "ERP Test")
            der = ssl.PEM_cert_to_DER_cert(TEST_CA)
            self.assertEqual(metadata["sha256"], hashlib.sha256(der).hexdigest().upper())
            response = self.client.get(url)
            self.assertEqual(response.content, TEST_CA.encode())
            self.assertEqual(response["Cache-Control"], "no-store")
            for content in (b"invalid", der + b"secret", TEST_CA.encode() + b"-----BEGIN PRIVATE KEY-----"):
                path.write_bytes(content)
                self.assertEqual(self.client.get(url).status_code, 404)
                self.assertIsNone(self.client.get(self.url).json()["certificate"])


# Solo la parte pública de una CA de prueba.
TEST_CA = """-----BEGIN CERTIFICATE-----
MIIBejCCASGgAwIBAgIUNajJL14+0ZCuRmsCnmvaOskEKVMwCgYIKoZIzj0EAwIw
EzERMA8GA1UEAwwIRVJQIFRlc3QwHhcNMjYxMjI5MTgzNzQ2WhcNMzYxMjI2MTgz
NzQ2WjATMREwDwYDVQQDDAhFUlAgVGVzdDBZMBMGByqGSM49AgEGCCqGSM49AwEH
A0IABOaKr+iYo9RieR2fDuriJSP/Pi7KLRP86CgNv5vKQBXE5Gfqjqiz12Z/rkG3
spQHEknO/YJJAeti2IlW6Cb1ECyjUzBRMB0GA1UdDgQWBBQibHAEfb8jFngKHgr4
CFilQr3hcDAfBgNVHSMEGDAWgBQibHAEfb8jFngKHgr4CFilQr3hcDAPBgNVHRMB
Af8EBTADAQH/MAoGCCqGSM49BAMCA0cAMEQCIHVBbx0UB3AxyoccXuZDIDxGFd7G
ab3+Tu8L1hxPcFG3AiBjVNly3Zppz/0OnLYHXoHYIFnT8n7EKulw6pjsAVqIHw==
-----END CERTIFICATE-----
"""
