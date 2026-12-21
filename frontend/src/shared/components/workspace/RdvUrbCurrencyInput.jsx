function normalizeAmount(digits) {
  if (!digits) return "";

  const clean = digits
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "");

  const padded = clean.padStart(3, "0");

  return `${padded.slice(0, -2)}.${padded.slice(-2)}`;
}

function formatAmount(value) {
  if (value === "" || value == null) return "";

  const [integer, decimals = ""] = String(value).split(".");

  const formatted = integer.replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ","
  );

  return `$${formatted}.${decimals.padEnd(2, "0").slice(0, 2)}`;
}

export default function RdvUrbCurrencyInput({
  value = "",
  onChange,
  className = "",
  required = true,
  ...props
}) {
  function handleChange(event) {
    const digits = event.target.value.replace(/\D/g, "");

    const clean = digits.replace(/^0+(?=\d)/, "");

    if (clean.length > 16) return;

    const amount = normalizeAmount(clean);

    onChange?.({
      target: {
        name: props.name,
        value: amount,
      },
    });
  }

  return (
    <input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      required={required}
      aria-label={props["aria-label"] ?? "Importe"}
      placeholder="$0.00"
      className={`w-28 text-right tabular-nums ${className}`}
      value={formatAmount(value)}
      onChange={handleChange}
    />
  );
}
