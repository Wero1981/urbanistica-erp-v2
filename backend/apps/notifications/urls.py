from django.urls import path

from .views.manual import ManualView, ResolveView
from .views.notification import NotificationList, Read, Snooze, Summary
from .views.notification_rule import CompanyRuleView, RuleListView, RuleView

app_name = "notifications"
urlpatterns = [
    path("manual/", ManualView.as_view(), name="manual"),
    path("<int:pk>/resolve/", ResolveView.as_view(), name="resolve"),
    path("", NotificationList.as_view(), name="list"),
    path("summary/", Summary.as_view(), name="summary"),
    path("history/", NotificationList.as_view(history=True), name="history"),
    path("<int:pk>/read/", Read.as_view(), name="read"),
    path("read-all/", Read.as_view(), name="read-all"),
    path("<int:pk>/snooze/", Snooze.as_view(), name="snooze"),
    path("rules/", RuleListView.as_view(), name="rules"),
    path("rules/<slug:code>/", RuleView.as_view(), name="rule"),
    path("companies/<int:company_id>/rules/", RuleListView.as_view(), name="company-rules"),
    path("companies/<int:company_id>/rules/<slug:code>/", CompanyRuleView.as_view(), name="company-rule"),
]
