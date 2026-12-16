import RdvButton from "../ui/RdvButton.jsx";

export default function RdvUrbButton({className = "", ...props}) {
  return <RdvButton {...props} className={`min-h-7! rounded! px-2! py-1! text-xs! ${className}`}/>;
}
