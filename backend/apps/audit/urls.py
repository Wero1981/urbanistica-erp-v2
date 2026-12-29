from django.urls import path

from .models import AuditLog
from .views.connections import ConnectionListView, HeartbeatView
from .views.log import AuditLogListView
from .views.activity import ActivityView, DeniedNavigationView

app_name = "audit"
urlpatterns = [
    path("heartbeat/", HeartbeatView.as_view(), name="heartbeat"),
    path("connections/", ConnectionListView.as_view(), name="connections"),
    path("logs/", AuditLogListView.as_view(), name="logs"),
    path("denied/", DeniedNavigationView.as_view(), name="denied"),
    path("select-company/", ActivityView.as_view(), {"action": AuditLog.Action.SELECT_COMPANY}, name="select"),
    path("navigate/<slug:destination>/", ActivityView.as_view(), {"action": AuditLog.Action.NAVIGATE}, name="navigate"),
    path("logout/", ActivityView.as_view(), {"action": AuditLog.Action.LOGOUT}, name="logout"),
]
