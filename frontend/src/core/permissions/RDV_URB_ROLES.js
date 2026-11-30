export const RDV_URB_ROLES = { administrador: 'Administrador', capturista: 'Capturista', consulta: 'Consulta' };
export function rdvUrbGetRole(user) {
  const code = typeof user?.role === 'string' ? user.role : user?.role?.code;
  return Object.hasOwn(RDV_URB_ROLES, code) ? code : null;
}
export function rdvUrbCanAccess(role, module) {
  if (!Object.hasOwn(RDV_URB_ROLES, role)) return false;
  return !['usuarios', 'roles'].includes(module) || role === 'administrador';
}
export function rdvUrbCanWrite(role) { return ['administrador', 'capturista'].includes(role); }
