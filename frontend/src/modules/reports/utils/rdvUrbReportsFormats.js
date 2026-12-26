/**
 * Formatos utilizados por los reportes.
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


export function rdvUrbReportsMoney(value) {
  return currencyFormatter.format(Number(value ?? 0));
}


export function rdvUrbReportsCompactMoney(value) {
  return compactFormatter.format(Number(value ?? 0));
}


export function rdvUrbReportsNumber(value) {
  return numberFormatter.format(Number(value ?? 0));
}


export function rdvUrbReportsPercent(value) {

  if (value === null || value === undefined) {
    return "—";
  }

  return `${Number(value).toFixed(2)} %`;
}


export function rdvUrbReportsMonth(value) {

  if (!value) {
    return "—";
  }

  const date = new Date(`${value}-01T00:00:00Z`);

  return monthFormatter.format(date);
}


export function rdvUrbReportsDate(value) {

  if (!value) {
    return "—";
  }

  const [year, month, day] = value.split("-");

  return `${day}/${month}/${year}`;
}
