import { rdvUrbValidateDate } from "./rdvUrbValidators.js";
import { rdvUrbMaskIsoDate } from "./rdvUrbMasks.js";

export function rdvUrbToday(now = new Date()) {
  return [now.getFullYear(), now.getMonth()+1, now.getDate()].map(n => String(n).padStart(2,"0")).join("-");
}

export const rdvUrbDisplayDate = rdvUrbMaskIsoDate;

export function rdvUrbParseDate(text) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return "";
  const iso = text.split("/").reverse().join("-");
  return rdvUrbValidateDate(iso) ? iso : "";
}
