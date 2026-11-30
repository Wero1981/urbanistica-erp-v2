"""Cuentas bancarias asociadas a las empresas de Urbanística ERP V2."""

from django.db import models
from django.core.exceptions import ValidationError
from django.core.validators import RegexValidator


def validate_clabe(value):
    """
    Valida la longitud, estructura y dígito de control
    de una CLABE interbancaria mexicana.
    """

    if len(value) != 18 or not value.isascii() or not value.isdigit():
        raise ValidationError(
            "La CLABE debe contener exactamente 18 dígitos."
        )

    weights = (3, 7, 1)

    total = sum(
        (int(digit) * weights[index % 3]) % 10
        for index, digit in enumerate(value[:17])
    )

    check_digit = (10 - total % 10) % 10

    if check_digit != int(value[-1]):
        raise ValidationError(
            "El dígito de control de la CLABE no es válido."
        )


def validate_card_number(value):
    """
    Valida el número de tarjeta bancaria mediante
    el algoritmo de Luhn.
    """

    if not value.isascii() or not value.isdigit():
        raise ValidationError(
            "El número de tarjeta debe contener solo dígitos."
        )

    if not 13 <= len(value) <= 19:
        raise ValidationError(
            "El número de tarjeta debe contener entre 13 y 19 dígitos."
        )

    total = 0

    for index, digit in enumerate(reversed(value)):
        number = int(digit)

        if index % 2 == 1:
            number *= 2

            if number > 9:
                number -= 9

        total += number

    if total % 10 != 0:
        raise ValidationError(
            "El número de tarjeta no es válido."
        )


class CompanyBankAccount(models.Model):
    """Cuenta bancaria perteneciente a una empresa."""

    # Empresa propietaria de la cuenta bancaria.
    company = models.ForeignKey(
        "companies.Company",
        on_delete=models.CASCADE,
        related_name="bank_accounts",
    )

    # Institución bancaria.
    bank_name = models.CharField(
        "institución bancaria",
        max_length=150,
    )

    # Nombre del titular de la cuenta.
    account_holder = models.CharField(
        "titular de la cuenta",
        max_length=200,
    )

    # Número de cuenta bancaria.
    account_number = models.CharField(
        "número de cuenta",
        max_length=30,
        validators=[
            RegexValidator(
                regex=r"^[0-9]+\Z",
                message="El número de cuenta debe contener solo dígitos.",
            )
        ],
    )

    # CLABE interbancaria mexicana.
    clabe = models.CharField(
        "CLABE interbancaria",
        max_length=18,
        blank=True,
        validators=[validate_clabe],
    )

    # Identificación parcial de la tarjeta asociada.
    card_last_four = models.CharField(
        "últimos cuatro dígitos de la tarjeta",
        max_length=4,
        blank=True,
        validators=[
            RegexValidator(
                regex=r"^[0-9]{4}\Z",
                message="Debe contener exactamente cuatro dígitos.",
            )
        ],
    )

    # Moneda utilizada por la cuenta.
    currency = models.CharField(
        "moneda",
        max_length=3,
        default="MXN",
        validators=[
            RegexValidator(
                regex=r"^[A-Z]{3}\Z",
                message="La moneda debe contener tres letras mayúsculas.",
            )
        ],
    )

    # Nombre interno para identificar la cuenta.
    alias = models.CharField(
        "nombre identificador",
        max_length=100,
        blank=True,
    )

    # Información adicional.
    notes = models.TextField(
        "observaciones",
        blank=True,
    )

    # Control de baja lógica.
    is_active = models.BooleanField(
        "activa",
        default=True,
    )

    # Fecha de creación.
    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    # Fecha de última modificación.
    updated_at = models.DateTimeField(
        auto_now=True,
    )

    class Meta:
        db_table = "company_bank_accounts"

        verbose_name = "cuenta bancaria empresarial"

        verbose_name_plural = "cuentas bancarias empresariales"

        ordering = ["company", "bank_name", "id"]

        constraints = [
            models.UniqueConstraint(
                fields=[
                    "company",
                    "bank_name",
                    "account_number",
                ],
                name="unique_company_bank_account",
            )
        ]

    def __str__(self):
        """Representación de la cuenta con número parcialmente oculto."""

        return f"{self.bank_name} - ****{self.account_number[-4:]}"
