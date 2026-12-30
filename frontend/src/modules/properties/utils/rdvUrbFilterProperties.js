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
    return !query || [row.asset?.code, row.asset?.name, typeNames.get(typeId) ?? row.property_type_name, row.street,
      row.neighborhood, city, region, row.postal_code, row.cadastral_key]
      .some(value => normalize(value).includes(query));
  });
  return { filtered, invalidRange, states: options(states, state), municipalities: options(municipalities, municipality) };
}

function options(values, current) {
  // Mantener visible el filtro si se da de baja el último registro coincidente.
  if (current) values.add(current);
  return [...values].sort((a, b) => a.localeCompare(b, "es-MX")).map(value => ({ value, label: value }));
}

export const RDV_URB_EMPTY_VEHICLE_FILTERS = {
  search: "", type: "", brand: "", state: "", minimum: "", maximum: "",
};

export function rdvUrbFilterVehicles(records, filters) {
  const { type, brand, state, minimum, maximum } = filters;
  const query = normalize(filters.search);
  const invalidRange = minimum !== "" && maximum !== "" && Number(minimum) > Number(maximum);
  const types = new Set();
  const brands = new Set();
  const states = new Set();
  const filtered = records.filter(row => {
    const category = row.vehicle_type?.trim();
    const make = row.brand?.trim();
    const region = row.registration_state?.trim();
    if (category) types.add(category);
    if (make) brands.add(make);
    if (region) states.add(region);
    if ((type && type !== category) || (brand && brand !== make) || (state && state !== region)) return false;
    if (minimum !== "" || maximum !== "") {
      if (!row.year || (minimum !== "" && row.year < Number(minimum)) ||
          (maximum !== "" && row.year > Number(maximum))) return false;
    }
    return !query || [row.asset?.code, row.asset?.name, make, row.model, row.vin, row.plates, category, region, row.year]
      .some(value => normalize(value).includes(query));
  });
  return { filtered, invalidRange, types: options(types, type), brands: options(brands, brand), states: options(states, state) };
}
