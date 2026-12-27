from datetime import timedelta
from unittest.mock import patch

from django.utils import timezone
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import Role, SessionAccess, User
from ..models import AuditLog


class SessionAccessTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create(username="ana", role=Role.objects.create(code="consulta"))

    def setUp(self):
        self.token = AccessToken.for_user(self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.token}")

    def test_combined_denials_revoke_only_this_session(self):
        one = self.client.get("/api/users/", HTTP_ORIGIN="http://localhost:5173")
        exposed = one["Access-Control-Expose-Headers"].lower()
        self.assertIn("x-session-state", exposed)
        self.assertIn("x-access-attempts", exposed)
        self.assertEqual(one.status_code, 403)
        self.assertEqual(one["X-Access-Attempts"], "1")
        two = self.client.post("/api/audit/denied/", {"route": "/administracion"}, format="json")
        self.assertEqual(two["X-Access-Attempts"], "2")
        three = self.client.get("/api/users/")
        self.assertEqual(three["X-Session-State"], "preventive_logout")
        self.assertEqual(AuditLog.objects.filter(action="access_denied").count(), 3)
        self.assertEqual(AuditLog.objects.filter(action="logout").count(), 1)
        rejected = self.client.get("/api/auth/me/")
        self.assertEqual(rejected.status_code, 401)
        self.assertEqual(rejected["X-Session-State"], "preventive_logout")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(self.user)}")
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 200)

    def test_rolling_window_and_browser_termination(self):
        start = timezone.now()
        for seconds, count in [(0, 1), (240, 2), (301, 2), (310, 3)]:
            with patch("django.utils.timezone.now", return_value=start + timedelta(seconds=seconds)):
                response = self.client.post("/api/audit/denied/", {"route": "/datos/editar"}, format="json")
                self.assertEqual(response["X-Access-Attempts"], str(count))
        self.assertEqual(response["X-Session-State"], "preventive_logout")
        self.assertEqual(self.client.get("/api/companies/").status_code, 401)

    def test_normal_logout_revokes(self):
        self.assertEqual(self.client.post("/api/audit/logout/").status_code, 204)
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)
        self.assertFalse(SessionAccess.objects.get().preventive)

    def test_invalid_data_unknown_route_and_expired_token_do_not_count(self):
        self.assertEqual(self.client.post("/api/audit/denied/", {}, format="json").status_code, 400)
        self.assertEqual(self.client.get("/api/no-existe/").status_code, 404)
        self.token.set_exp(from_time=timezone.now() - timedelta(hours=1))
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.token}")
        response = self.client.get("/api/auth/me/")
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response["X-Session-State"], "expired")
        self.assertFalse(SessionAccess.objects.exists())
