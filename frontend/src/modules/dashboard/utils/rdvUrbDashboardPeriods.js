/**
 * Periodos disponibles para consultar el dashboard.
 */

export const RDV_URB_DASHBOARD_PERIODS = [
  { value: "current_month", label: "Este mes" },
  { value: "last_month", label: "Mes anterior" },
  { value: "last_3_months", label: "Últimos 3 meses" },
  { value: "last_6_months", label: "Últimos 6 meses" },
  { value: "current_year", label: "Este año" },
  { value: "last_year", label: "Año anterior" },
  { value: "custom", label: "Personalizado" },
];


function formatDate(date) {

  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}


export function rdvUrbGetDashboardPeriod(
  type = "current_year",
  today = new Date(),
) {

  const year = today.getFullYear();
  const month = today.getMonth();

  let startDate;
  let endDate = today;

  switch (type) {

    case "current_month":
      startDate = new Date(year, month, 1);
      break;

    case "last_month":
      startDate = new Date(year, month - 1, 1);
      endDate = new Date(year, month, 0);
      break;

    case "last_3_months":
      startDate = new Date(year, month - 2, 1);
      break;

    case "last_6_months":
      startDate = new Date(year, month - 5, 1);
      break;

    case "last_year":
      startDate = new Date(year - 1, 0, 1);
      endDate = new Date(year - 1, 11, 31);
      break;

    case "current_year":
    default:
      startDate = new Date(year, 0, 1);
      break;
  }

  return {
    startDate: formatDate(startDate),
    endDate: formatDate(endDate),
  };
}
