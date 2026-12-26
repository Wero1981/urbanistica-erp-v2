import { useState } from "react";
import { Pencil, UserCheck, UserPlus, Users, UserX } from "lucide-react";
import { RDV_URB_ROLES } from "../../../core/permissions/RDV_URB_ROLES.js";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvStatusBadge from "../../../shared/components/ui/RdvStatusBadge.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvUrbIconButton from "../../../shared/components/workspace/RdvUrbIconButton.jsx";
import RdvUrbConfirmDialog from "../../../shared/components/workspace/RdvUrbConfirmDialog.jsx";
import useRdvUrbUsers from "../hooks/useRdvUrbUsers.js";
import RdvUrbUserForm from "./RdvUrbUserForm.jsx";

function rdvUrbUserName(row) {
  return [row.first_name, row.last_name].filter(Boolean).join(" ");
}

export default function RdvUrbUsers({ modulesByRole }) {
  const { users, loading, error, retry, modal, open, close, saving, save, saveError, message } = useRdvUrbUsers();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const query = search.trim().toLocaleLowerCase("es-MX");
  const rows = users.filter(row =>
    (!role || row.role === role) && (!status || String(row.is_active) === status) &&
    [row.username, rdvUrbUserName(row), row.email].some(value => value?.toLocaleLowerCase("es-MX").includes(query)));
  const columns = [
    { key: "username", header: "Usuario" },
    { key: "name", header: "Nombre", render: row => rdvUrbUserName(row) || "—" },
    { key: "email", header: "Correo electrónico" },
    { key: "role", header: "Rol global", render: row => RDV_URB_ROLES[row.role] ?? "Sin asignar" },
    { key: "is_active", header: "Estado", render: row =>
      <RdvStatusBadge variant={row.is_active ? "success" : "neutral"}>{row.is_active ? "Activo" : "Inactivo"}</RdvStatusBadge> },
    { key: "actions", header: "Acciones", render: row => <div className="flex gap-1">
      <RdvUrbIconButton icon={Pencil} label={`Editar a ${row.username}`} onClick={() => open(row)} disabled={saving}/>
      <RdvUrbIconButton icon={row.is_active ? UserX : UserCheck}
        label={`${row.is_active ? "Desactivar" : "Reactivar"} a ${row.username}`}
        onClick={() => open(row, true)} disabled={saving}/>
    </div> },
  ];
  const deactivate = modal?.record?.is_active;
  const action = deactivate ? "Desactivar" : "Reactivar";
  return <section className="space-y-3 rounded-lg border border-border bg-surface p-3">
    <RdvSectionHeading icon={Users}>Usuarios</RdvSectionHeading>
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1 basis-64">
        <RdvInput label="Buscar" id="user-search" type="search" placeholder="Usuario, nombre o correo"
          value={search} onChange={event => setSearch(event.target.value)}/>
      </div>
      <label className="min-w-0 flex-1 basis-40">Rol global
        <RdvSelect value={role} onChange={event => setRole(event.target.value)}
          options={[{ value: "", label: "Todos los roles" }, ...Object.entries(RDV_URB_ROLES).map(([value, label]) => ({ value, label }))]}/>
      </label>
      <label className="min-w-0 flex-1 basis-32">Estado
        <RdvSelect value={status} onChange={event => setStatus(event.target.value)}
          options={[{ value: "", label: "Todos" }, { value: "true", label: "Activos" }, { value: "false", label: "Inactivos" }]}/>
      </label>
      <RdvUrbButton onClick={() => open()} disabled={saving || loading || Boolean(error)}>
        <UserPlus size={16}/>Nuevo usuario
      </RdvUrbButton>
    </div>
    {message && <p role="status" className="text-success">{message}</p>}
    {!modal && saveError && <p role="alert" className="text-danger">{saveError}</p>}
    {error && <RdvUrbButton variant="secondary" onClick={retry}>Reintentar</RdvUrbButton>}
    <RdvDataTable compact columns={columns} data={rows} loading={loading} error={error}
      caption="Usuarios del sistema" emptyTitle={users.length ? "Sin coincidencias" : "Sin usuarios registrados"}/>
    {modal && (modal.toggleStatus ?
      <RdvUrbConfirmDialog message={`¿${action} a ${modal.record.username} en todas las empresas?`}
        confirmLabel={action} onCancel={close} onConfirm={() => save({ is_active: true })}/> :
      <RdvUrbUserForm modulesByRole={modulesByRole} record={modal.record} saving={saving} error={saveError} onCancel={close} onSave={save}/>)}
  </section>;
}
