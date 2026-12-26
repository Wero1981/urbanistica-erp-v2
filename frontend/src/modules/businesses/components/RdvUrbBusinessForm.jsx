import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbCanAccess } from "../../../core/permissions/RDV_URB_ROLES.js";
import { FileText } from "lucide-react";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import { useCallback } from "react";
import { Link } from "react-router-dom";
import { rdvUrbPropertyService } from "../../properties/index.js";
import RdvUrbEditableRow from "../../../shared/components/workspace/RdvUrbEditableRow.jsx";
import RdvUrbEditableTable from "../../../shared/components/workspace/RdvUrbEditableTable.jsx";
import useRdvUrbBusinessQuery from "../hooks/useRdvUrbBusinessQuery.js";
import useRdvUrbBusinessTypes from "../hooks/useRdvUrbBusinessTypes.js";
import { rdvUrbBusinessService } from "../services/rdvUrbBusinessService.js";

export default function RdvUrbBusinessForm({
  companyId, record, rows = [], editing, formRef, mutation, onSaved, onCancel,
}) {
  const { user } = useRdvUrbAuth();
  const visible = rdvUrbCanAccess(user.role, "propiedades");
  const properties = useRdvUrbBusinessQuery(useCallback(
    () => visible ? rdvUrbPropertyService.list(companyId) : Promise.resolve([]), [companyId, visible],
  ));
  const types = useRdvUrbBusinessTypes(companyId);
  const options = [...(types.data ?? [])];
  if (record?.business_type && !options.some(type => type.id === record.business_type)) {
    options.push({ id: record.business_type, name: record.business_type_name ?? "Tipo no disponible" });
  }
  const names = new Map(properties.data?.map(item => [item.id, item.asset.name]));
  const blocked = types.loading || types.error || (record && (properties.loading || properties.error));

  function submit(event) {
    event.preventDefault();
    if (!editing || blocked || mutation.busy) return;
    const data = new FormData(event.currentTarget);
    const payload = { name: data.get("name").trim() };
    const type = Number(data.get("business_type"));
    if (type !== record?.business_type) payload.business_type = type;
    if (record && visible) {
      payload.properties = [
        ...record.properties.filter(id => !names.has(id)),
        ...data.getAll("properties").map(Number),
      ];
    }
    mutation.run(() => rdvUrbBusinessService.save(companyId, record?.id, payload), onSaved);
  }

  return <form ref={formRef} onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
    {editing && <RdvSectionHeading icon={FileText} shortcut={record ? "Alt+1" : undefined}>Información del negocio</RdvSectionHeading>}
    {editing && types.loading && <p role="status">Cargando tipos de negocio…</p>}
    {editing && types.error && <p role="alert">{types.error} <button type="button" onClick={types.reload}>Reintentar catálogo</button></p>}
    {properties.error && <p role="alert">{properties.error} <button type="button" onClick={properties.reload}>Reintentar inmuebles</button></p>}
    <fieldset disabled={mutation.busy} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <RdvUrbEditableTable label="Negocios de la empresa" headers={["Nombre","Tipo de negocio","Inmuebles relacionados","Acciones"]}>
        {editing && <RdvUrbEditableRow onCancel={onCancel} saveDisabled={Boolean(blocked)}>
          <td><input aria-label="Nombre" name="name" required maxLength={200} pattern=".*\S.*"
            defaultValue={record?.name ?? ""} className="w-full min-w-36"/></td>
          <td><select aria-label="Tipo de negocio" name="business_type" required className="w-full"
            disabled={types.loading || Boolean(types.error)} defaultValue={record?.business_type ?? ""}>
            <option value="">Seleccione un tipo</option>
            {options.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}
          </select></td>
          <td>{!visible ? "Sin acceso" : record ? <div className="grid max-h-64 gap-1 overflow-auto py-1">
            {properties.loading && "Cargando inmuebles…"}
            {properties.data?.length === 0 && "Sin inmuebles disponibles"}
            {properties.data?.map(item => <label key={item.id} className="flex items-center gap-2">
              <input type="checkbox" name="properties" value={item.id} defaultChecked={record.properties.includes(item.id)}/>
              {item.asset.name}
            </label>)}
          </div> : "Se vinculan en la ficha"}</td>
        </RdvUrbEditableRow>}
        {rows.map(row => <tr key={row.id}>
          <td>{row.name}</td>
          <td>{row.business_type_name ?? "Sin tipo asignado"}</td>
          <td><div className="flex flex-wrap gap-2">{!visible ? "Sin acceso" : row.properties.length ? row.properties.map(id =>
            <Link className="text-blue-700 underline" key={id} to={`/propiedades/inmuebles/${id}`}>
              {names.get(id) || "Inmueble #" + id}
            </Link>) : "Sin inmuebles"}</div></td>
          <td><Link className="text-blue-700 underline" to={`/negocios/${row.id}`}>Ver información</Link></td>
        </tr>)}
        {!editing && !rows.length && <tr><td colSpan={4}>Sin negocios para mostrar</td></tr>}
      </RdvUrbEditableTable>
    </fieldset>
  </form>;
}
