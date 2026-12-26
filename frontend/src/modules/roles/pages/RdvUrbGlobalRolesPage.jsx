import useRdvUrbRolePermissions from "../hooks/useRdvUrbRolePermissions.js";
import { ShieldCheck } from "lucide-react";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import { RDV_URB_ROLES } from "../../../core/permissions/RDV_URB_ROLES.js";

const options = [
  { value: "none", label: "Sin acceso" },
  { value: "read", label: "Consulta" },
  { value: "write", label: "Captura" },
];

export default function RdvUrbGlobalRolesPage({ modules, renderUsers }) {
  const { saved, ...matrix } = useRdvUrbRolePermissions();
  if (!modules?.length) {
    return <p role="alert">No se cargó el catálogo de módulos. Actualice la página.</p>;
  }
  return <>
    {renderUsers?.(saved)}
    <RdvUrbRoleMatrix modules={modules} {...matrix}/>
  </>;
}

function RdvUrbRoleMatrix({ modules, draft, dirty, saving, change, save, cancel, message, error, retry }) {
  const columns = [
    { key: "label", header: "Módulo" },
    ...Object.entries(RDV_URB_ROLES).map(([role, name]) => ({
      key: role, header: name, render: row => {
        if (role === "administrador") return <span className="text-success">Acceso completo</span>;
        if (row.key === "administracion") return <span className="text-text-muted">Sin acceso</span>;
        const id = `permission-${role}-${row.key}`;
        return <div className="min-w-28">
          <label className="sr-only" htmlFor={id}>{name} · {row.label}</label>
          <RdvSelect id={id} options={options} disabled={saving} value={draft[role][row.key]}
            onChange={event => change(role, row.key, event.target.value)}/>
        </div>;
      },
    })),
  ];
  return <section className="space-y-3 rounded-lg border border-border bg-surface p-3">
    <RdvSectionHeading icon={ShieldCheck}>Roles globales</RdvSectionHeading>
    <p className="text-text-muted">Los cambios afectan a todos los usuarios del rol en todas las empresas.
      Captura permite consultar, crear y editar. Reportes solo ofrece consultas.</p>
    {error && <p role="alert" className="text-danger">{error}</p>}
    {!draft && (error ? <RdvUrbButton onClick={retry}>Reintentar</RdvUrbButton> :
      <p role="status">Cargando permisos…</p>)}
    {draft && <>
      <RdvDataTable compact caption="Permisos de los roles globales" columns={columns}
        data={modules.map(item => ({ ...item, id: item.key }))}/>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {message && <span role="status" className="mr-auto text-success">{message}</span>}
        <RdvUrbButton variant="secondary" disabled={!dirty || saving} onClick={cancel}>Cancelar</RdvUrbButton>
        <RdvUrbButton disabled={!dirty || saving} onClick={save}>{saving ? "Guardando…" : "Guardar permisos"}</RdvUrbButton>
      </div>
    </>}
  </section>;
}
