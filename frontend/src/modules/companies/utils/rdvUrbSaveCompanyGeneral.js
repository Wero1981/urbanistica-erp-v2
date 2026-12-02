/** Coordina las API existentes y conserva el ID del domicilio antes de subir archivos. */
export async function rdvUrbSaveCompanyGeneral({
  companyId, form, address, addressId, onAddressSaved, updateCompany,
  addressService, commitDocuments, onStage,
}) {
  onStage("los datos de la empresa");
  await updateCompany(companyId, form);
  onStage("el domicilio");
  const savedAddress = addressId == null
    ? await addressService.create(companyId, address)
    : await addressService.update(companyId, addressId, address);
  onAddressSaved(savedAddress.id);
  onStage("los adjuntos");
  await commitDocuments();
}
