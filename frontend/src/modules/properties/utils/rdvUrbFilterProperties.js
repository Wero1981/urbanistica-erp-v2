export const RDV_URB_EMPTY_PROPERTY_FILTERS = {
  search: "", type: "", state: "", municipality: "", minimum: "", maximum: "",
};

function normalize(value) {
  return String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
}

export function rdvUrbFilterProperties(records, typeNames, filters) {
  const { type, state, municipality, minimum, maximum } = filters;
  const query = normalize(filters.search);
  const invalidRange = minimum !== "" && maximum !== "" && Number(minimum) > Number(maximum);
  const states = new Set();
  const municipalities = new Set();
  const filtered = records.filter(row => {
    const region = row.state?.trim();
    const city = row.municipality?.trim();
    if (region) states.add(region);
    if (state && state !== region) return false;
    if (city) municipalities.add(city);
    if (municipality && municipality !== city) return false;
    const typeId = String(row.property_type);
    if (type && type !== typeId) return false;
    if (minimum !== "" || maximum !== "") {
      const area = Number(row.land_area);
      if (!String(row.land_area ?? "").trim() || !Number.isFinite(area)) return false;
      if (minimum !== "" && area < Number(minimum)) return false;
      if (maximum !== "" && area > Number(maximum)) return false;
    }
    return !query || [row.asset?.code, row.asset?.name, typeNames.get(typeId), row.street,
      row.neighborhood, city, region, row.postal_code, row.cadastral_key]
      .some(value => normalize(value).includes(query));
  });
  function options(values, current) {
    // Mantener visible el filtro si se da de baja el último registro coincidente.
    if (current) values.add(current);
    return [...values].sort((a, b) => a.localeCompare(b, "es-MX")).map(value => ({ value, label: value }));
  }
  return { filtered, invalidRange, states: options(states, state), municipalities: options(municipalities, municipality) };
}
