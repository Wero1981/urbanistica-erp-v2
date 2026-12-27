from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken
from apps.accounts.models import Role, User
from .models import Company, CompanyAddress, CompanyPartner, CompanyRepresentative


class CompanyAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.users = {}
        for code, _ in Role.ROLE_CHOICES:
            role = Role.objects.create(code=code)
            cls.users[code] = User.objects.create_user(username=code, email=f'{code}@example.test', role=role)
        cls.company = Company.objects.create(name='Empresa de prueba', trade_name='Compañía Ñ', rfc='ABC010101AB1')
        cls.inactive = Company.objects.create(name='Inactiva', is_active=False)

    def authenticate(self, role):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {AccessToken.for_user(self.users[role])}', HTTP_X_COMPANY_ID=str(self.company.pk))

    def test_anonymous_cannot_access_any_action(self):
        for method, url in [('get', '/api/companies/'), ('post', '/api/companies/'), ('get', f'/api/companies/{self.company.pk}/'), ('patch', f'/api/companies/{self.company.pk}/'), ('delete', f'/api/companies/{self.company.pk}/')]:
            self.assertEqual(getattr(self.client, method)(url).status_code, 401)

    def test_all_roles_read_global_companies_and_frontend_shape(self):
        for role in self.users:
            self.authenticate(role)
            response = self.client.get('/api/companies/', HTTP_X_COMPANY_ID='999999')
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.data['count'], 1)
            company = response.data['results'][0]
            self.assertTrue({'id', 'name', 'trade_name', 'rfc', 'is_active'} <= company.keys())
            self.assertNotIn('company', company)
            self.assertEqual(company['trade_name'], 'Compañía Ñ')
            self.assertEqual(self.client.get(f'/api/companies/{self.company.pk}/').status_code, 200)
            self.assertEqual(self.client.get(f'/api/companies/{self.inactive.pk}/').status_code, 404)

    def test_admin_and_capturista_create_put_patch(self):
        for role in ['administrador', 'capturista']:
            self.authenticate(role)
            response = self.client.post('/api/companies/', {'name': f'Nueva {role}', 'rfc': 'ABC010101AB1'}, format='json')
            self.assertEqual(response.status_code, 201, response.data)
            url = f'/api/companies/{response.data["id"]}/'
            self.assertEqual(self.client.put(url, {'name': 'Actualizada'}, format='json').status_code, 200)
            self.assertEqual(self.client.patch(url, {'trade_name': 'Sucursal'}, format='json').status_code, 200)
            self.assertEqual(self.client.get(url).data['trade_name'], 'Sucursal')

    def test_consulta_cannot_write(self):
        for method, url in [('post', '/api/companies/'), ('put', f'/api/companies/{self.company.pk}/'), ('patch', f'/api/companies/{self.company.pk}/'), ('delete', f'/api/companies/{self.company.pk}/')]:
            self.authenticate("consulta")
            self.assertEqual(getattr(self.client, method)(url, {'name': 'No permitido'}, format='json').status_code, 403)
        self.company.refresh_from_db()
        self.assertEqual(self.company.name, 'Empresa de prueba')

    def test_soft_delete_never_removes_row(self):
        self.authenticate('administrador')
        url = f'/api/companies/{self.company.pk}/'
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.company.refresh_from_db()
        self.assertFalse(self.company.is_active)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.get('/api/companies/').data['count'], 0)
        self.assertEqual(self.client.delete(url).status_code, 404)

    def test_capturista_cannot_bypass_soft_delete_policy(self):
        self.authenticate('capturista')
        url = f'/api/companies/{self.company.pk}/'
        self.assertEqual(self.client.delete(url).status_code, 403)
        self.assertEqual(self.client.patch(url, {'is_active': False}, format='json').status_code, 400)
        self.assertEqual(self.client.post('/api/companies/', {'name': 'Inactiva', 'is_active': False}, format='json').status_code, 400)

    def test_validation_and_unknown_company(self):
        self.authenticate('administrador')
        for data in [{}, {'name': ''}, {'name': 'Empresa', 'rfc': 'incorrecto'}, {'name': 'Empresa', 'company_type': 'invalid'}, {'name': 'Empresa', 'website': 'invalid'}]:
            self.assertEqual(self.client.post('/api/companies/', data, format='json').status_code, 400)
        self.assertEqual(self.client.get('/api/companies/999999/').status_code, 404)

    def test_page_number_pagination(self):
        Company.objects.bulk_create([Company(name=f'Empresa {i:03}') for i in range(51)])
        self.authenticate('consulta')
        first = self.client.get('/api/companies/?page=1').data
        second = self.client.get('/api/companies/?page=2').data
        self.assertEqual(first['count'], 52)
        self.assertEqual(len(first['results']), 50)
        self.assertIn('page=2', first['next'])
        self.assertEqual(len(second['results']), 2)
        self.assertIsNone(second['next'])
        self.assertFalse({c['id'] for c in first['results']} & {c['id'] for c in second['results']})

    def test_company_relations_crud_and_nested_people(self):
        """Administrador crea, consulta, modifica y desactiva relaciones."""
        self.authenticate('administrador')

        address = self.client.post('/api/company-addresses/', {
            'company': self.company.pk,
            'address_type': 'fiscal',
            'street': 'Reforma',
            'exterior_number': '100',
            'neighborhood': 'Centro',
            'postal_code': '06000',
            'municipality': 'Cuauhtémoc',
            'state': 'Ciudad de México',
            'country': 'México',
        }, format='json')
        self.assertEqual(address.status_code, 201, address.data)

        person = {
            'person_type': 'fisica',
            'first_name': 'Ana',
            'last_name': 'Pérez',
            'nationality': 'Mexicana',
        }
        partner = self.client.post('/api/company-partners/', {
            'company': self.company.pk,
            'person': person,
            'ownership_percentage': '40.00',
        }, format='json')
        self.assertEqual(partner.status_code, 201, partner.data)

        representative = self.client.post('/api/company-representatives/', {
            'company': self.company.pk,
            'person': {**person, 'first_name': 'Luis'},
            'position': 'Apoderado legal',
        }, format='json')
        self.assertEqual(representative.status_code, 201, representative.data)

        response = self.client.get(f'/api/company-partners/?company={self.company.pk}')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['results'][0]['person']['first_name'], 'Ana')

        partner_url = f'/api/company-partners/{partner.data["id"]}/'
        updated = self.client.patch(partner_url, {
            'ownership_percentage': '45.00',
            'person': {'first_name': 'Anabel'},
        }, format='json')
        self.assertEqual(updated.status_code, 200, updated.data)
        self.assertEqual(updated.data['person']['first_name'], 'Anabel')

        self.assertEqual(self.client.delete(partner_url).status_code, 204)
        self.assertFalse(CompanyPartner.objects.get(pk=partner.data['id']).is_active)
        self.assertEqual(CompanyAddress.objects.filter(is_active=True).count(), 1)
        self.assertEqual(CompanyRepresentative.objects.filter(is_active=True).count(), 1)

    def test_company_relations_respect_global_roles(self):
        """Consulta no escribe y capturista no elimina relaciones."""
        payload = {
            'company': self.company.pk,
            'address_type': 'fiscal',
            'street': 'Uno',
            'exterior_number': '1',
            'neighborhood': 'Centro',
            'postal_code': '06000',
            'municipality': 'Cuauhtémoc',
            'state': 'Ciudad de México',
        }
        self.authenticate('consulta')
        self.assertEqual(self.client.post('/api/company-addresses/', payload, format='json').status_code, 403)

        self.authenticate('capturista')
        created = self.client.post('/api/company-addresses/', payload, format='json')
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(
            self.client.delete(f'/api/company-addresses/{created.data["id"]}/').status_code,
            403,
        )


class CompanyM01Tests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.company = Company.objects.create(name="Empresa A")
        cls.other = Company.objects.create(name="Empresa B")
        cls.users = {}
        for code, _ in Role.ROLE_CHOICES:
            cls.users[code] = User.objects.create_user(username=code, email=f"{code}@m01.test", role=Role.objects.create(code=code))

    def setUp(self):
        import tempfile
        from .models import CompanyDocument
        from django.core.files.storage import FileSystemStorage
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.field = CompanyDocument._meta.get_field("file")
        self.storage = self.field.storage
        self.field.storage = FileSystemStorage(location=self.directory.name)
        self.addCleanup(setattr, self.field, "storage", self.storage)
        self.authenticate()

    def authenticate(self, role="administrador", company=None):
        self.client.force_authenticate(self.users[role])
        self.client.credentials(HTTP_X_COMPANY_ID=str((company or self.company).pk))

    def upload(self, name="documento.pdf", content=b"%PDF-1.7\nDocumento", kind="comprobante", **extra):
        from django.core.files.uploadedfile import SimpleUploadedFile
        return self.client.post("/api/company-documents/", {
            "company": self.company.pk, "document_type": kind, "title": "Documento",
            "file": SimpleUploadedFile(name, content), **extra,
        }, format="multipart")

    def test_documents_download_isolation_roles_and_soft_delete(self):
        from .models import CompanyDocument
        result = self.upload()
        self.assertEqual(result.status_code, 201, result.data)
        self.assertNotIn("file", result.data)
        url = f'/api/company-documents/{result.data["id"]}/'
        self.authenticate("consulta")
        response = self.client.get(url + "download/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(b"".join(response.streaming_content), b"%PDF-1.7\nDocumento")
        self.assertEqual(self.upload().status_code, 403)
        self.authenticate(company=self.other)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.get(url + "download/").status_code, 404)
        self.assertEqual(self.client.get("/api/company-documents/").data["count"], 0)
        self.assertEqual(self.upload().status_code, 400)
        self.authenticate("capturista")
        self.assertEqual(self.client.delete(url).status_code, 403)
        self.authenticate()
        self.assertEqual(self.client.delete(url).status_code, 204)
        document = CompanyDocument.objects.get(pk=result.data["id"])
        self.assertFalse(document.is_active)
        self.assertTrue(document.file.storage.exists(document.file.name))

    def test_representative_documents_cannot_cross_companies(self):
        from .models import Person
        person = Person.objects.create(first_name="Ana", last_name="Pérez")
        representative = CompanyRepresentative.objects.create(company=self.other, person=person)
        self.assertEqual(self.upload(representative=representative.pk).status_code, 400)
        representative.company = self.company
        representative.save()
        result = self.upload(representative=representative.pk, kind="asamblea")
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(result.data["representative"], representative.pk)

    def test_reject_private_keys_fake_certificates_and_manual_secrets(self):
        self.assertEqual(self.upload("firma.key", b"private", "fiel").status_code, 400)
        self.assertEqual(self.upload("firma.cer", b"invalid", "fiel").status_code, 400)
        self.assertEqual(self.upload("firma.key").status_code, 400)
        self.assertEqual(self.upload(password="secret").status_code, 400)
        self.assertEqual(self.upload(content=b"not a pdf").status_code, 400)

    def test_certificate_dates_are_extracted_from_pem_and_der(self):
        import subprocess
        from pathlib import Path
        # Clave efímera sólo para generar el certificado de prueba; nunca se envía a la API.
        key = str(Path(self.directory.name) / "test.key")
        cert = str(Path(self.directory.name) / "test.cer")
        subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key,
                        "-out", cert, "-days", "30", "-subj", "/CN=Prueba"], check=True, capture_output=True)
        pem = Path(cert).read_bytes()
        der = subprocess.run(["openssl", "x509", "-in", cert, "-outform", "DER"], check=True, capture_output=True).stdout
        for data, kind in [(pem, "fiel"), (der, "sello")]:
            result = self.upload("firma.cer", data, kind, valid_until="2099-01-01")
            self.assertEqual(result.status_code, 201, result.data)
            self.assertTrue(result.data["valid_from"])
            self.assertTrue(result.data["valid_until"])
            self.assertNotIn("2099", result.data["valid_until"])
        self.assertEqual(self.upload("firma.cer", pem + Path(key).read_bytes(), "fiel").status_code, 400)
        self.assertEqual(self.upload("firma.cer", der + b"extra", "sello").status_code, 400)

    def test_relation_isolation_and_company_cannot_be_changed(self):
        from .models import Person
        person = Person.objects.create(first_name="Ana", last_name="Pérez")
        records = [
            ("company-addresses", CompanyAddress.objects.create(company=self.company, street="Uno")),
            ("company-partners", CompanyPartner.objects.create(company=self.company, person=person, ownership_percentage=20)),
            ("company-representatives", CompanyRepresentative.objects.create(company=self.company, person=person)),
        ]
        for resource, record in records:
            url = f"/api/{resource}/{record.pk}/"
            self.assertEqual(self.client.patch(url, {"company": self.other.pk}, format="json").status_code, 400)
            self.authenticate(company=self.other)
            self.assertEqual(self.client.get(url).status_code, 404)
            self.assertEqual(self.client.patch(url, {}, format="json").status_code, 404)
            self.assertEqual(self.client.delete(url).status_code, 404)
            self.assertEqual(self.client.get(f"/api/{resource}/").data["count"], 0)
            self.authenticate()
        self.client.credentials()
        self.assertEqual(self.client.get("/api/company-partners/").status_code, 400)

    def test_bank_crud_validation_card_and_isolation(self):
        from .models import CompanyBankAccount
        payload = {"company": self.company.pk, "bank_name": " Banco ", "account_holder": " Empresa A ",
                   "account_number": "123456789", "clabe": "032180000118359719", "card_number": "4111111111111111"}
        result = self.client.post("/api/company-bank-accounts/", payload, format="json")
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(result.data["card_last_four"], "1111")
        self.assertNotIn("card_number", result.data)
        self.assertEqual(result.data["bank_name"], "BANCO")
        url = f'/api/company-bank-accounts/{result.data["id"]}/'
        self.assertEqual(self.client.post("/api/company-bank-accounts/", payload, format="json").status_code, 400)
        for field, value in [("clabe", "000000000000000001"), ("card_number", "4111111111111112"), ("account_number", "abc")]:
            self.assertEqual(self.client.patch(url, {field: value}, format="json").status_code, 400)
        updated = self.client.patch(url, {"alias": "Operaciones"}, format="json")
        self.assertEqual(updated.data["card_last_four"], "1111")
        cleared = self.client.patch(url, {"card_number": ""}, format="json")
        self.assertEqual(cleared.data["card_last_four"], "")
        self.authenticate(company=self.other)
        self.assertEqual(self.client.get(url).status_code, 404)
        self.authenticate("consulta")
        self.assertEqual(self.client.get(url).status_code, 200)
        self.assertEqual(self.client.patch(url, {"alias": "No"}, format="json").status_code, 403)
        self.authenticate("capturista")
        self.assertEqual(self.client.delete(url).status_code, 403)
        self.authenticate()
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(CompanyBankAccount.objects.get(pk=result.data["id"]).is_active)

    def test_representative_reuses_active_partner_identity(self):
        from .models import Person
        person = Person.objects.create(first_name="Ana", last_name="Pérez")
        partner = CompanyPartner.objects.create(company=self.company, person=person, ownership_percentage=25)
        url = "/api/company-representatives/"
        payload = {"company": self.company.pk, "person_id": person.pk, "position": "Apoderada"}
        count = Person.objects.count()
        result = self.client.post(url, payload, format="json")
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(result.data["person"]["id"], person.pk)
        self.assertEqual(Person.objects.count(), count)
        self.assertEqual(self.client.post(url, payload, format="json").status_code, 400)
        detail = f"{url}{result.data['id']}/"
        self.assertEqual(self.client.patch(detail, payload, format="json").status_code, 400)
        self.assertEqual(self.client.delete(detail).status_code, 204)
        partner.refresh_from_db()
        self.assertTrue(partner.is_active)
        self.assertEqual(partner.ownership_percentage, 25)
        self.assertEqual(self.client.post(url, payload, format="json").status_code, 201)

    def test_representative_requires_one_authorized_identity(self):
        from .models import Person
        person = Person.objects.create(first_name="Ana", last_name="Pérez")
        CompanyPartner.objects.create(company=self.other, person=person)
        url = "/api/company-representatives/"
        payload = {"company": self.company.pk, "person_id": person.pk}
        for data in (payload, {"company": self.company.pk},
                     {**payload, "person": {"first_name": "Ana", "last_name": "Pérez"}}):
            self.assertEqual(self.client.post(url, data, format="json").status_code, 400)
        CompanyPartner.objects.create(company=self.company, person=person, is_active=False)
        self.assertEqual(self.client.post(url, payload, format="json").status_code, 400)
        self.authenticate("consulta")
        self.assertEqual(self.client.post(url, payload, format="json").status_code, 403)

    def test_shared_person_update_does_not_modify_other_company(self):
        from .models import Person
        person = Person.objects.create(first_name="Ana", last_name="Pérez")
        representative = CompanyRepresentative.objects.create(company=self.company, person=person)
        local = CompanyPartner.objects.create(company=self.company, person=person)
        other = CompanyPartner.objects.create(company=self.other, person=person, ownership_percentage=10)
        response = self.client.patch(f"/api/company-representatives/{representative.pk}/",
                                     {"person": {"first_name": "Andrea"}}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        other.refresh_from_db()
        self.assertEqual(other.person.first_name, "Ana")
        representative.refresh_from_db()
        self.assertEqual(representative.person.first_name, "Andrea")
        self.assertNotEqual(other.person_id, representative.person_id)
        local.refresh_from_db()
        self.assertEqual(local.person_id, representative.person_id)

    def test_relation_dates_identity_and_contribution(self):
        person = {"person_type": "fisica", "first_name": "Ana", "last_name": "Pérez"}
        for resource, fields in [("company-partners", {"ownership_percentage": "20"}), ("company-representatives", {})]:
            payload = {"company": self.company.pk, "person": person, **fields,
                       "start_date": "2026-12-02", "end_date": "2026-01-01"}
            self.assertEqual(self.client.post(f"/api/{resource}/", payload, format="json").status_code, 400)
            payload.pop("end_date")
            payload["person"] = {}
            self.assertEqual(self.client.post(f"/api/{resource}/", payload, format="json").status_code, 400)
        response = self.client.post("/api/company-partners/", {"company": self.company.pk, "person": person,
                                    "ownership_percentage": "10", "contribution_amount": "-1"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_legacy_files_remain_readable_and_new_paths_are_distinct(self):
        from pathlib import Path
        from django.test import override_settings
        from .services.documents import CompanyDocumentStorage
        from .models.document import company_document_path
        from .models import CompanyDocument
        with override_settings(MEDIA_ROOT=self.directory.name, COMPANY_DOCUMENT_ROOT=str(Path(self.directory.name) / "private")):
            legacy = Path(self.directory.name) / "legacy.pdf"
            legacy.write_bytes(b"%PDF-1.7 antiguo")
            storage = CompanyDocumentStorage()
            with storage.open("legacy.pdf", "rb") as stream:
                self.assertEqual(stream.read(), b"%PDF-1.7 antiguo")
            document = CompanyDocument(company=self.company)
            self.assertNotEqual(company_document_path(document, "legacy.pdf"), company_document_path(document, "legacy.pdf"))
            with self.assertRaises(ValueError):
                storage.url("legacy.pdf")

    def test_document_limits_and_unauthenticated_download(self):
        result = self.upload()
        self.assertEqual(self.upload(content=b"%PDF-" + b"x" * (10 * 1024 * 1024)).status_code, 400)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(f'/api/company-documents/{result.data["id"]}/download/').status_code, 401)
