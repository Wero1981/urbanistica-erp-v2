import { CarFront, FileText, Files, House, MapPin, Wallet } from "lucide-react";

const acquisition = { key: "acquisition", label: "Adquisición", icon: Wallet };
const documents = { key: "documents", label: "Documentación", icon: Files };

export const RDV_URB_PROPERTY_BLOCKS = [
  { key: "identity", label: "Información general", icon: House },
  { key: "location", label: "Ubicación", icon: MapPin },
  acquisition,
  { key: "deed", label: "Escritura", icon: FileText },
  documents,
];

export const RDV_URB_VEHICLE_BLOCKS = [
  { key: "identity", label: "Información general", icon: CarFront },
  acquisition,
  documents,
];
