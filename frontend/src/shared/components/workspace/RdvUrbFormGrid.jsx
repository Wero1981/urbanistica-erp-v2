export default function RdvUrbFormGrid({children, minWidth = "15rem", className = ""}) {
  return <div className={`rdv-urb-grid ${className}`} style={{"--field-width": minWidth}}>{children}</div>;
}
