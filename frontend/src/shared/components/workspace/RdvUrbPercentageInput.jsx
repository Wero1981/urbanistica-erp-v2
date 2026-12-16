export default function RdvUrbPercentageInput(props) {
  return <input type="number" required min="0.01" max="100" step="0.01"
    aria-label="Porcentaje" className="w-28 text-right" {...props}/>;
}
