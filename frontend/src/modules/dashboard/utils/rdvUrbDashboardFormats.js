/**
 * Formatos utilizados por el dashboard ejecutivo.
 */

const currencyFormatter = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});


const compactFormatter = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  notation: "compact",
  maximumFractionDigits: 1,
});


const numberFormatter = new Intl.NumberFormat("es-MX");


const monthFormatter = new Intl.DateTimeFormat("es-MX", {
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});


export function rdvUrbDashboardMoney(value) {
  return currencyFormatter.format(Number(value ?? 0));
}


export function rdvUrbDashboardCompactMoney(value) {
  return compactFormatter.format(Number(value ?? 0));
}


export function rdvUrbDashboardNumber(value) {
  return numberFormatter.format(Number(value ?? 0));
}


export function rdvUrbDashboardPercent(value) {

  if (value === null || value === undefined) {
    return "—";
  }

  return `${Number(value).toFixed(2)} %`;
}


export function rdvUrbDashboardMonth(value) {

  if (!value) {
    return "—";
  }

  const date = new Date(`${value}-01T00:00:00Z`);

  return monthFormatter.format(date);
}


export function rdvUrbDashboardDate(value) {

  if (!value) {
    return "—";
  }

  const [year, month, day] = value.split("-");

  return `${day}/${month}/${year}`;
}
