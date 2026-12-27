"""Reglas de captura compartidas sin cambios en los datos históricos."""
import re
from datetime import date

from rest_framework import serializers


def validate_rfc(value, person_type=None):
    if not value:
        return value
    prefix = {"fisica": 4, "moral": 3}.get(person_type)
    pattern = rf"[A-ZÑ&]{{{prefix}}}[0-9]{{6}}[A-Z0-9]{{3}}" if prefix else r"[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}"
    if not re.fullmatch(pattern, value):
        raise serializers.ValidationError("El RFC no corresponde al tipo de persona.")
    offset = len(value) - 9
    year, month, day = (int(value[offset + i:offset + i + 2]) for i in (0, 2, 4))
    for century in (1900, 2000):
        try:
            date(century + year, month, day)
            return value
        except ValueError:
            pass
    raise serializers.ValidationError("La fecha del RFC no es válida.")


def curp_check_digit(value):
    alphabet = "0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ"
    total = sum(alphabet.index(char) * (18 - index) for index, char in enumerate(value[:17]))
    return (10 - total % 10) % 10


def validate_curp(value):
    if not value:
        return value
    pattern = r"[A-Z][AEIOUX][A-Z]{2}[0-9]{6}[HM](AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)[B-DF-HJ-NP-TV-Z]{3}[A-Z0-9][0-9]"
    if not re.fullmatch(pattern, value):
        raise serializers.ValidationError("La estructura de la CURP no es válida.")
    try:
        date((1900 if value[16].isdigit() else 2000) + int(value[4:6]), int(value[6:8]), int(value[8:10]))
    except ValueError:
        raise serializers.ValidationError("La fecha de la CURP no es válida.")
    if curp_check_digit(value[:17]) != int(value[-1]):
        raise serializers.ValidationError("El dígito verificador de la CURP no es válido.")
    return value


def validate_phone(value):
    if value and not re.fullmatch(r"(?:[0-9]{10}|\+[1-9][0-9]{1,14})", value):
        raise serializers.ValidationError("Ingrese 10 dígitos o un teléfono internacional con + y código de país.")
    return value


class CaptureNormalizationMixin:
    """Normaliza solo los campos declarados antes de ejecutar sus validadores."""

    uppercase_fields = ()
    digit_fields = ()
    phone_fields = ()

    def to_internal_value(self, data):
        data = data.copy()
        for field in self.uppercase_fields:
            if field in data and isinstance(data[field], str):
                data[field] = data[field].strip().upper()
        for field in self.digit_fields:
            if field in data and isinstance(data[field], str):
                data[field] = re.sub(r"[\s-]", "", data[field])
        for field in self.phone_fields:
            if field in data and isinstance(data[field], str):
                data[field] = re.sub(r"[\s()\-]", "", data[field])
        return super().to_internal_value(data)


class IdentityValidationMixin(CaptureNormalizationMixin):
    uppercase_fields = ("rfc", "curp")
    phone_fields = ("phone",)
    identity_type_field = "person_type"

    def validate_rfc(self, value):
        return validate_rfc(value)

    def validate_curp(self, value):
        return validate_curp(value)

    def validate_phone(self, value):
        return validate_phone(value)

    def validate(self, attrs):
        attrs = super().validate(attrs)
        type_field = self.identity_type_field
        if "rfc" in attrs or type_field in attrs:
            person_type = attrs.get(type_field, getattr(self.instance, type_field, None))
            if person_type is None and not self.root.partial:
                person_type = self.Meta.model._meta.get_field(type_field).default
            rfc = attrs.get("rfc", getattr(self.instance, "rfc", ""))
            try:
                validate_rfc(rfc, person_type)
            except serializers.ValidationError as error:
                raise serializers.ValidationError({"rfc": error.detail})
        return attrs
