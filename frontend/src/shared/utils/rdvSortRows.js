const collator = new Intl.Collator("es-MX", { numeric: true, sensitivity: "base" });

export function rdvSortRows(rows, sort, columns) {
  if (!sort) return rows;
  const column = columns.find(item => item.key === sort.key);
  const value = column.value ?? (row => row[column.key]);
  return [...rows].sort((a, b) => {
    const left = value(a);
    const right = value(b);
    const empty = item => item == null || item === "";
    if (empty(left) || empty(right)) return Number(empty(left)) - Number(empty(right));
    const difference = column.numeric ? Number(left) - Number(right) : collator.compare(left, right);
    return sort.direction === "ascending" ? difference : -difference;
  });
}
