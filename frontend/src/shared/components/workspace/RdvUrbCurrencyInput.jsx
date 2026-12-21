import RdvMaskedInput from "../ui/RdvMaskedInput.jsx";

export default function RdvUrbCurrencyInput({ className = "", ...props }) {
  return <RdvMaskedInput compact mask="currency" required min="0.01"
    aria-label="Importe" placeholder="$0.00"
    className={`w-28 text-right tabular-nums ${className}`} {...props} />;
}
