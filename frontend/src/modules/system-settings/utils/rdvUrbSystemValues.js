export function rdvUrbSystemDate(value) {
  return value && new Date(value).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
}

export function rdvUrbAccessWarnings(network, alternative) {
  const key = alternative ? "alternative" : "primary";
  const warnings = [];
  if (!network[key + "_url"]) warnings.push("Dirección sin configurar o sin verificar.");
  else if (!network[key + "_available"]) {
    warnings.push(network[key + "_available"] === false ? "Dirección no disponible." : "Disponibilidad sin comprobar.");
  }
  if (alternative) {
    if (network.assignment === "dhcp") warnings.push("La IP dinámica puede cambiar.");
    if (network.protocol === "http" || network.alternative_certificate_ok === false) {
      warnings.push("La IP no dispone de un certificado HTTPS válido.");
    } else if (network.protocol === "https" && !network.alternative_certificate_ok) {
      warnings.push("Certificado de la IP sin comprobar.");
    }
  } else {
    if (network.dns_ok === false) warnings.push("Falló la resolución DNS. Prueba con la dirección alternativa.");
    if (network.certificate_ok === false) warnings.push("Certificado HTTPS no válido.");
  }
  return warnings;
}
