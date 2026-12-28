import json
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
