from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.models import Role, User
from apps.audit.models import AuditLog
from apps.companies.models import Company
from apps.properties.models import Vehicle, Asset
from ..models import Notification
from ..services.engine import refresh


class ManualTests(APITestCase):
    base = "/api/notifications/"

    @classmethod
    def setUpTestData(cls):
        cls.users = {code: User.objects.create(username=code, email=code + "@example.test",
                     role=Role.objects.create(code=code)) for code, _ in Role.ROLE_CHOICES}
        cls.company = Company.objects.create(name="Principal")
        cls.other = Company.objects.create(name="Otra")
        cls.headers = {"HTTP_X_COMPANY_ID": str(cls.company.pk)}

    def setUp(self):
        self.client.force_authenticate(self.users["administrador"])
        self.data = dict(title="Pagar predial", module="companies", due_date=timezone.localdate().isoformat(),
                         priority="warning", recipient_roles=["consulta"], repeat="yearly")

    def create(self, **changes):
        return self.client.post(self.base + "manual/", {**self.data, **changes}, format="json", **self.headers)

    def test_manual_visibility_and_recurrence(self):
        pk = self.create().data["id"]
        refresh(self.company.pk)
        url = self.base + f"{pk}/resolve/"
        self.assertFalse(Notification.objects.get(pk=pk).resolved_at)
        self.client.force_authenticate(self.users["consulta"])
        self.assertEqual(self.create().status_code, 403)
        self.assertEqual(self.client.post(url, **self.headers).status_code, 403)
        self.assertEqual(self.client.get(self.base + "?scope=all").data["count"], 1)
        self.client.force_authenticate(self.users["capturista"])
        self.assertEqual(self.client.get(self.base + "?scope=all").data["count"], 0)
        self.client.force_authenticate(self.users["administrador"])
        self.assertEqual(self.client.post(url, HTTP_X_COMPANY_ID=str(self.other.pk)).status_code, 404)
        self.assertEqual(self.client.post(url, **self.headers).status_code, 204)
        self.assertEqual(self.client.post(url, **self.headers).status_code, 404)
        next_item = self.client.get(self.base + "?scheduled=true&scope=all").data["results"][0]
        self.assertGreater(next_item["due_date"], self.data["due_date"])
        self.assertEqual(self.client.post(self.base + str(next_item["id"]) + "/resolve/", {"stop": True},
                                          format="json", **self.headers).status_code, 204)
        self.assertFalse(Notification.objects.filter(manual=True, resolved_at=None).exists())

    def test_global_summary_and_read_scope(self):
        pk = self.create().data["id"]
        self.create()
        AuditLog.objects.create(module="administration", action="permission_change")
        refresh()
        response = self.client.get(self.base + "summary/?scope=all")
        self.assertEqual(response.data["unread"], 3)
        self.client.post(self.base + "read-all/?scope=all", {"ids": [pk]}, format="json")
        self.assertEqual(self.client.get(self.base + "summary/?scope=all").data["unread"], 2)
        self.assertEqual(self.client.get(self.base + "summary/").data["unread"], 1)
        self.assertEqual(len(self.client.get(self.base + "rules/").data), 20)

    def test_scheduled_and_company_validation(self):
        asset = Asset.objects.create(company=self.other, category="vehicle", code="V-1")
        vehicle = Vehicle.objects.create(asset=asset, brand="Demo", model="Modelo")
        self.assertEqual(self.create(module="vehicles", object_id=vehicle.pk).status_code, 400)
        due = timezone.localdate() + timedelta(days=10)
        self.assertEqual(self.create(due_date=str(due), advance_days=3).status_code, 201)
        self.assertEqual(self.client.get(self.base + "?scope=all").data["count"], 0)
        self.assertEqual(self.client.get(self.base + "?scope=all&scheduled=true").data["count"], 1)

    def test_series_with_shared_rule_keep_independent_days(self):
        self.create(due_date="2099-01-10", repeat="monthly")
        pk = self.create(title="Otra serie", due_date="2099-01-31", repeat="monthly").data["id"]
        for expected in ("2099-02-28", "2099-03-31"):
            self.assertEqual(self.client.post(self.base + f"{pk}/resolve/", **self.headers).status_code, 204)
            item = Notification.objects.get(title="Otra serie", resolved_at=None)
            self.assertEqual(str(item.due_date), expected)
            pk = item.pk
