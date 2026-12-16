export function rdvUrbToday(now = new Date()) {
  return [now.getFullYear(), now.getMonth()+1, now.getDate()].map(n => String(n).padStart(2,"0")).join("-");
}

export const rdvUrbDisplayDate = value => value?.split("-").reverse().join("/") || "";

export function rdvUrbParseDate(text) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return "";
  const iso = text.split("/").reverse().join("-");
  const date = new Date(iso+"T00:00:00Z");
  return !isNaN(date.getTime()) && date.toISOString().startsWith(iso) && !iso.startsWith("0000") ? iso : "";
}

