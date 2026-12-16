export default function RdvUrbCurrencyInput(props) {
  return <input type="number" required min="0.01" max="99999999999999.99" step="0.01"
    aria-label="Importe" className="w-28 text-right" {...props}/>;
}
