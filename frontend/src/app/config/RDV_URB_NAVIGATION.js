/**
 * Configuración central de navegación de Urbanística ERP V2.
 *
 * Módulos del espacio de trabajo de la empresa activa.
 *
 * @module config/navigation
 */

import {
  Building2,
  House,
  BriefcaseBusiness,
  Wallet,
  ChartNoAxesCombined,
} from "lucide-react";

/**
 * Catálogo de módulos del sistema.
 *
 * @type {Array<{
 *   key: string,
 *   label: string,
 *   icon: import("react").ComponentType,
 *   group: string,
 *   description: string
 * }>}
 */
export const RDV_URB_NAVIGATION = [
  {
    key: "datos",
    label: "Datos",
    icon: Building2,
    group: "workspace",
    description: "Información general, fiscal y jurídica de la empresa.",
  },
  {
    key: "propiedades",
    label: "Propiedades",
    icon: House,
    group: "workspace",
    description: "Inmuebles, unidades, propietarios y ubicaciones.",
  },
  {
    key: "negocios",
    label: "Negocios",
    icon: BriefcaseBusiness,
    group: "workspace",
    description: "Socios.",
  },
  {
    key: "finanzas",
    label: "Finanzas",
    icon: Wallet,
    group: "workspace",
    description: "Ingresos, gastos, pagos y cobros.",
  },
  {
    key: "reportes",
    label: "Reportes",
    icon: ChartNoAxesCombined,
    group: "workspace",
    description: "Indicadores, resultados y rentabilidad.",
  },
];
