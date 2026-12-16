export { rdvUrbToday, rdvUrbDisplayDate } from "../../../shared/utils/rdvUrbDate.js";

export function rdvUrbStatus(row, date) {
  if (date < row.start_date) return "Futura";
  return row.end_date && date > row.end_date ? "Finalizada" : "Vigente";
}

const formatter = new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN"});
export const rdvUrbMoney = amount => amount == null ? "—" : formatter.format(amount);

export function rdvUrbMergeSavedRow(rows, saved) {
  const index = rows.findIndex(row => row.id === saved.id);
  if (index < 0) return [saved, ...rows];
  const next = rows.slice();
  next[index] = saved;
  return next;
}
