/** Confirma cada adjunto por separado para retirar sólo operaciones exitosas de la cola. */
export async function rdvUrbCommitCompanyDocuments({ companyId, pending, removals, service, onCreated, onRemoved }) {
  for (const item of pending) {
    const record = await service.create(companyId, item);
    onCreated(item, record);
  }
  for (const id of removals) {
    await service.remove(companyId, id);
    onRemoved(id);
  }
}
