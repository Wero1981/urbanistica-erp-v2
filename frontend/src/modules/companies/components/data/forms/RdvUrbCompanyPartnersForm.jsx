/** Sección CRUD de socios empresariales. */

import { rdvUrbCompanyPartnerService } from "../../../services/rdvUrbCompanyDataService.js";
import RdvUrbCompanyPeopleForm from "./RdvUrbCompanyPeopleForm.jsx";

/** Renderiza la captura de múltiples socios. */
export default function RdvUrbCompanyPartnersForm(props) {
  return <RdvUrbCompanyPeopleForm {...props} kind="partner" service={rdvUrbCompanyPartnerService} />;
}
