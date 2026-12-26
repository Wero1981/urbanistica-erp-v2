from django.urls import path
from .views import LoginView, CurrentUserView, RolePermissionsView

urlpatterns = [
    path("role-permissions/", RolePermissionsView.as_view(), name="role-permissions"),
    path("login/", LoginView.as_view(), name="auth-login"),
    path("me/", CurrentUserView.as_view(), name="auth-me"),
]
