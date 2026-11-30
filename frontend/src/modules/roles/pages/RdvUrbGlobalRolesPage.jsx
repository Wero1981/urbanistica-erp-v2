import RdvPageHeader from "../../../shared/components/layout/RdvPageHeader.jsx";
import RdvDataTable from "../../../shared/components/tables/RdvDataTable.jsx";
import RdvStatusBadge from "../../../shared/components/ui/RdvStatusBadge.jsx";
import { RDV_URB_ROLES, rdvUrbCanWrite } from "../../../core/permissions/RDV_URB_ROLES.js";

const columns = [
  { key: 'name', header: 'Rol global' },
  { key: 'scope', header: 'Alcance' },
  { key: 'write', header: 'Captura', render: (row) => <RdvStatusBadge variant={row.write ? 'success' : 'neutral'}>{row.write ? 'Permitida' : 'Solo consulta'}</RdvStatusBadge> },
  { key: 'admin', header: 'Usuarios y roles', render: (row) => row.admin ? 'Administración' : 'Sin acceso' },
];

const data = Object.entries(RDV_URB_ROLES).map(([id, name]) => ({ id, name, scope: 'Todas las empresas', write: rdvUrbCanWrite(id), admin: id === 'administrador' }));

export default function RdvUrbGlobalRolesPage() {

  return <div className="space-y-7">
    <RdvPageHeader title="Roles globales" description="El rol del usuario se conserva al cambiar de empresa." />
    <RdvDataTable caption="Permisos de los roles globales" columns={columns} data={data} />
  </div>;

}
