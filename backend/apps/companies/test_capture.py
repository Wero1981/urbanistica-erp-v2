"""Regresión de captura, normalización y contratos de serializadores."""
from decimal import Decimal

from django.test import SimpleTestCase
from rest_framework import serializers

from apps.companies.models import Company, Person
from apps.companies.models.bank_account import validate_card_number, validate_clabe
from apps.companies.serializers import CompanySerializer, PersonSerializer, CompanyBankAccountSerializer
from apps.companies.validators import validate_rfc, validate_curp, validate_phone
from apps.locations.validators import validate_postal_code
from apps.properties.serializers.vehicle import VehicleSerializer
from apps.properties.serializers.property import PropertySerializer


class CaptureValidationTests(SimpleTestCase):
    def test_optional_identity(self):
        for validator in (validate_rfc, validate_curp, validate_phone, validate_postal_code):
            self.assertEqual(validator(""), "")
        serializer = PersonSerializer(data={"first_name": "José", "last_name": "Muñoz", "rfc": "", "curp": "", "phone": ""})
        self.assertTrue(serializer.is_valid(), serializer.errors)

    def test_rfc_person_type_and_dates(self):
        self.assertEqual(validate_rfc("ABC010101AB1", "moral"), "ABC010101AB1")
        self.assertEqual(validate_rfc("ABCD000229AB1", "fisica"), "ABCD000229AB1")
        for value, kind in (("ABC010101AB1", "fisica"), ("ABCD010101AB1", "moral"), ("ABC010229AB1", "moral")):
            with self.subTest(value=value), self.assertRaises(serializers.ValidationError):
                validate_rfc(value, kind)

    def test_curp(self):
        self.assertEqual(validate_curp("GODE561231HDFRRN00"), "GODE561231HDFRRN00")
        for value in ("GODE561231HDFRRN08", "GODE560231HDFRRN09", "GODE561231HXXRRN09"):
            with self.subTest(value=value), self.assertRaises(serializers.ValidationError):
                validate_curp(value)

    def test_normalization_before_validation(self):
        serializer = PersonSerializer(data={"person_type": "fisica", "first_name": "José", "last_name": "Muñoz", "rfc": "abcd000229ab1", "phone": "+34 (911) 234-567", "curp": "gode561231hdfrrn00"})
        self.assertTrue(serializer.is_valid(), serializer.errors)
        self.assertEqual(serializer.validated_data["phone"], "+34911234567")
        self.assertEqual(serializer.validated_data["rfc"], "ABCD000229AB1")
        self.assertEqual(serializer.validated_data["first_name"], "José")
        company = CompanySerializer(data={"name": "Empresa", "rfc": "abc010101ab1"})
        self.assertTrue(company.is_valid(), company.errors)

    def test_partial_identity_and_legacy_values(self):
        instance = Person(person_type="moral", business_name="Empresa", rfc="ABC010101AB1")
        serializer = PersonSerializer(instance, data={"rfc": "abc010101ab1"}, partial=True)
        self.assertTrue(serializer.is_valid(), serializer.errors)
        changed = CompanySerializer(Company(company_type="moral", rfc="ABC010101AB1"), data={"company_type": "fisica"}, partial=True)
        self.assertFalse(changed.is_valid())
        legacy = PersonSerializer(Person(first_name="José", last_name="Muñoz", rfc="histórico"), data={"phone": "4421234567"}, partial=True)
        self.assertTrue(legacy.is_valid(), legacy.errors)

    def test_phone_and_postal_code(self):
        for phone in ("4421234567", "+34911234567"):
            self.assertEqual(validate_phone(phone), phone)
        for phone in ("123", "+0123456789", "+1234567890123456"):
            with self.assertRaises(serializers.ValidationError):
                validate_phone(phone)
        self.assertEqual(validate_postal_code("06000"), "06000")
        for code in ("6000", "123456", "１２３４５", "abcde"):
            with self.assertRaises(serializers.ValidationError):
                validate_postal_code(code)

    def test_existing_bank_validators_and_write_only_card(self):
        validate_clabe("032180000118359719")
        validate_card_number("4111111111111111")
        serializer = CompanyBankAccountSerializer()
        self.assertTrue(serializer.fields["card_number"].write_only)
        self.assertTrue(serializer.fields["card_last_four"].read_only)
        self.assertEqual(serializer.fields["account_number"].run_validation("000123"), "000123")
        for field, value in (("clabe", "032180000118359718"), ("card_number", "4111111111111112"), ("account_number", "abc")):
            with self.subTest(field=field), self.assertRaises(serializers.ValidationError):
                serializer.fields[field].run_validation(value)

    def test_vehicle_and_property_limits(self):
        vehicle = VehicleSerializer(data={"brand": "Honda", "model": "Accord", "vin": "1hgcm82633a004352", "plates": "abc-123"})
        self.assertTrue(vehicle.is_valid(), vehicle.errors)
        self.assertEqual(vehicle.validated_data["vin"], "1HGCM82633A004352")
        self.assertEqual(vehicle.validated_data["plates"], "ABC-123")
        for vin in ("123", "1HGCM82633A00435I", "1HGCM82633A00435Q"):
            with self.assertRaises(serializers.ValidationError):
                vehicle.validate_vin(vin)
        property_serializer = PropertySerializer()
        for field in ("land_area", "construction_area"):
            with self.assertRaises(serializers.ValidationError):
                getattr(property_serializer, f"validate_{field}")(Decimal("-0.01"))
        self.assertEqual(property_serializer.validate_levels(32767), 32767)
        with self.assertRaises(serializers.ValidationError):
            property_serializer.validate_levels(32768)

    def test_decimal_precision_and_dates(self):
        fields = PropertySerializer().fields
        self.assertEqual(fields["initial_value"].run_validation("99999999999999.99"), Decimal("99999999999999.99"))
        for value in ("100000000000000.00", "1.001", "NaN", "Infinity"):
            with self.subTest(value=value), self.assertRaises(serializers.ValidationError):
                fields["initial_value"].run_validation(value)
        for value in ("2023-02-29", "2026-04-31", "0000-01-01"):
            with self.assertRaises(serializers.ValidationError):
                fields["acquisition_date"].run_validation(value)
