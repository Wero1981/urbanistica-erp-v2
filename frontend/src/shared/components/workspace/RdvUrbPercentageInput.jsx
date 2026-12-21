import RdvMaskedInput from "../ui/RdvMaskedInput.jsx";

export default function RdvUrbPercentageInput({ className = "", ...props }) {
  return <RdvMaskedInput compact mask="percentage" required min="0.01" max="100"
    aria-label="Porcentaje" placeholder="0.00 %"
    className={`w-28 text-right tabular-nums ${className}`} {...props} />;
}
