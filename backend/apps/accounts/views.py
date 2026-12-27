from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import AuthenticationFailed, ParseError, PermissionDenied, ValidationError
from apps.audit.services.changes import AuditedWriteMixin
from apps.audit.models import AuditLog
from apps.audit.services.authentication import record_login
from rest_framework.generics import GenericAPIView, RetrieveAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet
from rest_framework_simplejwt.authentication import JWTAuthentication
from .models import Role, RoleModulePermission, SessionAccess, User
from .permissions import HasGlobalRole, IsGlobalAdministrator, module_levels
from .serializers import LoginSerializer, CurrentUserSerializer, UserSerializer


class LoginView(GenericAPIView):
    serializer_class = LoginSerializer
    permission_classes = (AllowAny,)
    # JWTAuthentication supplies the Bearer challenge for invalid credentials.
    authentication_classes = (JWTAuthentication,)

    def perform_authentication(self, request):
        # Ignore expired/stale Authorization headers when signing in again.
        pass

    def post(self, request):
        try:
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
        except (AuthenticationFailed, ParseError, ValidationError):
            record_login(request, AuditLog.Action.LOGIN_FAILED)
            raise
        except PermissionDenied:
            record_login(request, AuditLog.Action.ACCESS_DENIED, serializer.authenticated_user)
            raise

        SessionAccess.objects.filter(expires_at__lt=timezone.now()).delete()
        record_login(request, AuditLog.Action.LOGIN, serializer.authenticated_user)
        return Response(serializer.validated_data)


class CurrentUserView(RetrieveAPIView):
    serializer_class = CurrentUserSerializer
    permission_classes = (HasGlobalRole,)

    def get_object(self):
        return self.request.user


class UserViewSet(AuditedWriteMixin, ModelViewSet):
    queryset = User.objects.select_related("role").order_by("id")
    serializer_class = UserSerializer
    permission_classes = (IsGlobalAdministrator,)

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=("is_active",))


class RolePermissionsView(AuditedWriteMixin, GenericAPIView):
    permission_classes = (IsGlobalAdministrator,)

    def get(self, request):
        return Response({role.code: module_levels(role) for role in Role.objects.prefetch_related(
            "module_permissions").filter(code__in=dict(Role.ROLE_CHOICES))})

    @transaction.atomic
    def put(self, request):
        data = request.data
        editable = {Role.CAPTURISTA, Role.CONSULTA}
        if not isinstance(data, dict) or set(data) != editable:
            raise ValidationError({"detail": "Solo puede configurar Capturista y Consulta."})
        for levels in data.values():
            if (not isinstance(levels, dict) or set(levels) != set(RoleModulePermission.MODULES)
                    or any(value not in RoleModulePermission.LEVELS for value in levels.values())):
                raise ValidationError({"detail": "Revise los módulos y niveles de acceso."})
        roles = list(Role.objects.select_for_update().filter(code__in=editable).order_by("pk"))
        if len(roles) != len(editable):
            raise ValidationError({"detail": "Faltan roles globales en el sistema."})
        for role in roles:
            for module, level in data[role.code].items():
                RoleModulePermission.objects.update_or_create(role=role, module=module, defaults={"level": level})
        return self.get(request)
