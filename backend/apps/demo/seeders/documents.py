"""PDF locales válidos, sin certificados, red ni librerías adicionales."""
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management.base import CommandError
from django.utils.datastructures import MultiValueDict

from apps.companies.models import CompanyDocument
from apps.companies.services.documents import CompanyDocumentStorage, validate_document
from apps.properties.models import PropertyDocument
from apps.properties.services.documents import PropertyDocumentStorage, validate_property_document_changes
from .context import digest
from .data import MARKER


def demo_pdf(title):
    """Documento de una página con tabla xref y marca visible en cada archivo."""
    def escape(value):
        return value.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    lines = ["DEMOSTRACIÓN", "SIN VALIDEZ LEGAL NI FISCAL", title[:90],
             "Documento ficticio generado para Urbanística ERP.",
             "No acredita identidad, propiedad, pago ni facultades legales."]
    stream = ("BT /F1 14 Tf 45 760 Td " + " 0 -32 Td ".join(
        f"({escape(line)}) Tj" for line in lines) + " ET").encode("cp1252", errors="replace")
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>",
               b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
               b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
               b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
               f"<< /Length {len(stream)} >>\nstream\n".encode() + stream + b"\nendstream"]
    content = b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"
    offsets = [0]
    for index, obj in enumerate(objects, 1):
        offsets.append(len(content))
        content += f"{index} 0 obj\n".encode() + obj + b"\nendobj\n"
    position = len(content)
    content += b"xref\n0 6\n0000000000 65535 f \n"
    content += b"".join(f"{offset:010d} 00000 n \n".encode() for offset in offsets[1:])
    return content + f"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{position}\n%%EOF\n".encode()


def attach_pdf(ctx, instance, field_name, title):
    content = demo_pdf(title)
    filename = "DEMOSTRACION.pdf"
    upload = SimpleUploadedFile(filename, content, content_type="application/pdf")
    validate_document(upload)
    if isinstance(instance, PropertyDocument):
        validate_property_document_changes(
            [{"slot": instance.slot, "file": "upload"}], MultiValueDict({"upload": [upload]}),
            {str(instance.payment_id)} if instance.payment_id else set())
    field = instance._meta.get_field(field_name)
    storage = field.storage
    if type(storage) not in (CompanyDocumentStorage, PropertyDocumentStorage):
        raise CommandError("El generador requiere el almacenamiento privado local existente; no conecta servicios externos.")
    if ctx.dry_run:
        setattr(instance, field_name, "demo-dry-run/DEMOSTRACION.pdf")
    else:
        name = field.generate_filename(instance, filename)
        if storage.exists(name):
            raise CommandError("Colisión de archivo de demostración; no se sobrescribió el archivo.")
        # Registrar antes de escribir permite limpiar incluso una escritura parcial.
        ctx.files.append((storage, name))
        saved_name = storage.save(name, ContentFile(content), max_length=field.max_length)
        if saved_name != name:
            ctx.files.append((storage, saved_name))
        setattr(instance, field_name, saved_name)
        ctx.file_manifest.append(dict(model=instance._meta.label_lower,
            field=field_name, name=saved_name, sha256=digest(content)))
    instance.full_clean()
    instance.save()
    ctx.track(instance)


def seed_documents(ctx, company, partners, representative, properties, businesses):
    for kind, title in (("acta", "Acta constitutiva"), ("rfc", "Constancia fiscal"),
                        ("comprobante", "Domicilio fiscal"), ("asamblea", "Asamblea de socios")):
        document = CompanyDocument(company=company, document_type=kind, title=f"DEMO {title}",
                                   description=MARKER, uploaded_by=ctx.administrator)
        attach_pdf(ctx, document, "file", f"{company.prefix} - {title}")
    for partner in partners:
        document = CompanyDocument(company=company, partner=partner, document_type="identificacion",
            title=f"DEMO Identificación {partner.person}", description=MARKER, uploaded_by=ctx.administrator)
        attach_pdf(ctx, document, "file", document.title)
    document = CompanyDocument(company=company, representative=representative, document_type="poder",
        title="DEMO Poder del representante legal", description=MARKER, uploaded_by=ctx.administrator)
    attach_pdf(ctx, document, "file", document.title)
    for item in properties:
        for slot in ("cadastral_file", "deed_file"):
            document = PropertyDocument(property=item, slot=slot, name="DEMOSTRACION.pdf",
                                        size=len(demo_pdf(item.asset.code)))
            attach_pdf(ctx, document, "file", item.asset.code)
        for payment in item.payments.all():
            document = PropertyDocument(property=item, payment=payment, slot=f"receipt-{payment.pk}",
                                        name="DEMOSTRACION.pdf", size=len(demo_pdf(item.asset.code)))
            attach_pdf(ctx, document, "file", item.asset.code)
    for business in businesses:
        for participation in business.participations.all():
            attach_pdf(ctx, participation, "agreement", f"Convenio - {business.name}")
        for movement in business.movements.all():
            attach_pdf(ctx, movement, "receipt", f"Comprobante - {movement.reference}")
        for distribution in business.distributions.all():
            for allocation in distribution.allocations.all():
                for payment in allocation.payments.all():
                    attach_pdf(ctx, payment, "receipt", f"Pago de utilidades - {payment.reference}")
