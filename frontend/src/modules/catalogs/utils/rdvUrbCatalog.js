export const RDV_URB_CATALOGS = [
  { module: "Patrimonio", title: "Tipos de inmueble", path: "property-types", prefix: true,
    description: "El prefijo forma parte del identificador patrimonial. Las claves y los prefijos son permanentes." },
  { module: "Negocios", title: "Tipos de negocio", path: "business-types",
    description: "Clasificación de los negocios de todas las empresas. La clave es permanente." },
  { module: "Finanzas", title: "Categorías de ingresos", path: "financial-categories", kind: "income",
    description: "Clasificación de los ingresos de la empresa activa." },
  { module: "Finanzas", title: "Categorías de gastos", path: "financial-categories", kind: "expense",
    description: "Clasificación de los gastos de la empresa activa." },
];

const normalize = value => value.trim().replace(/\s+/gu, " ");
const fold = value => normalize(value).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

export function rdvUrbFilterCatalog(rows, search, state) {
  const text = fold(search);
  return rows.filter(row => (!state || String(row.is_active) === state)
    && [row.name, row.code, row.prefix].some(value => value && fold(value).includes(text)));
}

export function rdvUrbCatalogPayload(catalog, values, editing) {
  const data = { name: normalize(values.name) };
  if (!editing) {
    if (catalog.kind) data.kind = catalog.kind;
    else data.code = values.code.trim();
    if (catalog.prefix) data.prefix = values.prefix.trim().toUpperCase();
  }
  return data;
}

export function rdvUrbCatalogErrors(catalog, data, rows, id) {
  const errors = {};
  if (!data.name || data.name.length > (catalog.kind ? 120 : 100)) errors.name = "Revise el nombre y su longitud.";
  if ("code" in data && !/^[a-zA-Z0-9_-]{1,50}$/.test(data.code)) errors.code = "Use letras sin acentos, números, guion o guion bajo.";
  if ("prefix" in data && !/^[A-Z0-9]{1,10}$/.test(data.prefix)) errors.prefix = "Use hasta 10 letras mayúsculas o números.";
  if (data.prefix === "VEH") errors.prefix = "Prefijo reservado para vehículos.";
  for (const key of ["name", "code", "prefix"]) {
    if (data[key] && rows.some(row => row.id !== id && row[key] && fold(row[key]) === fold(data[key]))) {
      errors[key] = "Este valor ya existe. Revise también los registros inactivos.";
    }
  }
  return errors;
}
