export const RDV_URB_ROLES = { administrador: 'Administrador', capturista: 'Capturista', consulta: 'Consulta' };
export function rdvUrbGetRole(user) {
  const code = typeof user?.role === 'string' ? user.role : user?.role?.code;
  return Object.hasOwn(RDV_URB_ROLES, code) ? code : null;
}

export function rdvUrbModuleLevel(role, module) {
  const code = rdvUrbGetRole({ role });
  if (!code) return "none";
  if (code === "administrador") return "write";
  if (["administracion", "usuarios", "roles"].includes(module)) return "none";
  if (typeof role === "string") return code === "capturista" ? "write" : "read";
  const level = role.modules?.[module];
  return ["read", "write"].includes(level) ? level : "none";
}

export function rdvUrbCanAccess(role, module) {
  return rdvUrbModuleLevel(role, module) !== "none";
}
export function rdvUrbCanWrite(role, module) {
  return rdvUrbModuleLevel(role, module) === "write";
}
