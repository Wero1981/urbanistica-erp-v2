// Suma exacta en centavos, sin operaciones de punto flotante.
function amountToCents(amount) {
  const [integer, decimals = ""] = String(amount).split(".");
  return BigInt(integer) * 100n + BigInt(decimals.padEnd(2, "0"));
}

export function rdvUrbFormatCents(cents) {
  const digits = cents.toString().padStart(3, "0");
  const integer = digits.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `$${integer}.${digits.slice(-2)}`;
}

export function rdvUrbGroupMovements(rows) {
  const groups = new Map();

  for (const row of rows) {
    const month = row.date.slice(0, 7);
    if (!groups.has(month)) {
      groups.set(month, { month, rows: [], total: 0n, activeCount: 0 });
    }

    const group = groups.get(month);
    group.rows.push(row);

    // Los cancelados se muestran como historial, pero no afectan el subtotal.
    if (row.status === "posted") {
      group.total += amountToCents(row.amount);
      group.activeCount++;
    }
  }

  return [...groups.values()].sort((a, b) => b.month.localeCompare(a.month));
}

export function rdvUrbMonthLabel(month) {
  const [year, number] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("es-MX", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, number - 1, 1))).toUpperCase();
}
