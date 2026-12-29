import uuid
from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone


class ConnectionQuerySet(models.QuerySet):
    def with_status(self):
        now = timezone.now()
        return self.annotate(status=models.Case(
            models.When(closed_at__isnull=False, then=models.Value("disconnected")),
            models.When(last_seen__lte=now - timedelta(minutes=5), then=models.Value("disconnected")),
            models.When(last_seen__lte=now - timedelta(seconds=60), then=models.Value("idle")),
            default=models.Value("online"),
        ))


class Connection(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    jti = models.CharField(max_length=64, unique=True, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    company_id = models.BigIntegerField(null=True)
    company_name = models.CharField(max_length=255, blank=True)
    ip_address = models.GenericIPAddressField(null=True)
    operating_system = models.CharField(max_length=32, blank=True)
    browser = models.CharField(max_length=32, blank=True)
    started_at = models.DateTimeField()
    last_seen = models.DateTimeField(db_index=True)
    closed_at = models.DateTimeField(null=True)

    objects = ConnectionQuerySet.as_manager()
