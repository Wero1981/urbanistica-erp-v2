from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication

from .models import SessionAccess


class SessionJWTAuthentication(JWTAuthentication):
    """Comprueba la revocación después de validar el JWT con Simple JWT."""

    def get_user(self, validated_token):
        user = super().get_user(validated_token)
        revoked = SessionAccess.objects.filter(
            jti=validated_token["jti"], revoked_at__isnull=False,
        ).values_list("preventive", flat=True).first()
        if revoked is not None:
            code = "preventive_logout" if revoked else "session_closed"
            raise AuthenticationFailed({"detail": "La sesión ha finalizado.", "code": code})
        return user
