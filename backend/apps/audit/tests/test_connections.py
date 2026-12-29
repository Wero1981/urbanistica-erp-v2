from datetime import timedelta
from unittest.mock import patch

from django.test import RequestFactory, SimpleTestCase, override_settings
from django.utils import timezone
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Role, User
from apps.companies.models import Company
from ..models import AuditLog, Connection
from ..services.client import client_ip


class ClientIPTests(SimpleTestCase):
    def address(self, peer, chain):
        return client_ip(RequestFactory().get("/", REMOTE_ADDR=peer, HTTP_X_FORWARDED_FOR=chain))

    @override_settings(TRUSTED_PROXIES=())
    def test_no_implicit_trust(self):
        self.assertEqual(self.address("127.0.0.1", "192.0.2.1"), "127.0.0.1")

    @override_settings(TRUSTED_PROXIES=("127.0.0.1", "172.20.0.0/28", "::1"))
    def test_proxy_chain(self):
        self.assertEqual(self.address("192.0.2.1", "203.0.113.5"), "192.0.2.1")
        self.assertEqual(self.address("127.0.0.1", "203.0.113.5, 192.0.2.1, 172.20.0.2"), "192.0.2.1")
        self.assertEqual(self.address("::1", "2001:db8::1"), "2001:db8::1")
        self.assertEqual(self.address("127.0.0.1", "192.0.2.1, invalid"), "127.0.0.1")


class ConnectionTests(APITestCase):
    beat = "/api/audit/heartbeat/"
    url = "/api/audit/connections/"

    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create(username="admin", role=Role.objects.create(code=Role.ADMINISTRADOR))
        cls.reader = User.objects.create(username="ana", email="ana@example.org",
                                         role=Role.objects.create(code=Role.CONSULTA))
        cls.company = Company.objects.create(name="Norte")

    def login(self, user):
        token = AccessToken.for_user(user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        return token

    @override_settings(TRUSTED_PROXIES=("127.0.0.1",))
    def test_session_identity_and_logout(self):
        first = self.login(self.reader)
        headers = {"HTTP_X_FORWARDED_FOR": "192.0.2.7", "HTTP_USER_AGENT": "Windows Firefox/123",
                   "HTTP_X_COMPANY_ID": str(self.company.pk)}
        for _ in range(3):
            self.assertEqual(self.client.post(self.beat, **headers).status_code, 204)
        self.assertFalse(AuditLog.objects.exists())
        row = Connection.objects.get()
        self.assertEqual((row.company_id, row.browser, row.operating_system), (self.company.pk, "Firefox", "Windows"))
        self.assertEqual(row.ip_address, "192.0.2.7")
        self.assertEqual(row.jti, first["jti"])
        self.login(self.reader)
        self.client.post(self.beat)
        self.assertEqual(Connection.objects.count(), 2)
        self.assertEqual(self.client.post("/api/audit/logout/", **headers).status_code, 204)
        self.assertEqual(AuditLog.objects.get().ip_address, row.ip_address)
        self.assertEqual(self.client.post(self.beat).status_code, 401)
        self.login(self.admin)
        response = self.client.get(self.url)
        self.assertNotIn(first["jti"].encode(), response.content)
        self.assertEqual(response.json()["counts"], {"online": 1, "idle": 0, "disconnected": 1})
        self.assertEqual(len(self.client.get(self.url, {"company": "Norte", "username": "ana",
                                                         "status": "online"}).json()["results"]), 1)
        self.assertEqual(self.client.get(self.url, {"status": "invalid"}).status_code, 400)

    def test_boundaries(self):
        self.login(self.admin)
        self.client.post(self.beat)
        last = Connection.objects.get().last_seen
        for seconds, expected in [(59, "online"), (60, "idle"), (299, "idle"), (300, "disconnected")]:
            with patch("django.utils.timezone.now", return_value=last + timedelta(seconds=seconds)):
                self.assertEqual(self.client.get(self.url).json()["results"][0]["status"], expected)

    def test_permissions_and_preventive_close(self):
        self.assertEqual(self.client.post(self.beat).status_code, 401)
        self.login(self.admin)
        self.client.post(self.beat)
        other = Connection.objects.get()
        self.login(self.reader)
        self.assertEqual(self.client.post(self.beat, {"id": str(other.id)}, format="json").status_code, 400)
        self.assertEqual(self.client.post(self.beat, HTTP_X_COMPANY_ID="invalid").status_code, 400)
        self.client.post(self.beat)
        for _ in range(3):
            self.assertEqual(self.client.get(self.url).status_code, 403)
        self.assertIsNotNone(Connection.objects.get(user=self.reader).closed_at)
        other.refresh_from_db()
        self.assertIsNone(other.closed_at)
