/** Sección CRUD de representantes legales. */

import { rdvUrbCompanyRepresentativeService } from "../../../services/rdvUrbCompanyDataService.js";
import RdvUrbCompanyPeopleForm from "./RdvUrbCompanyPeopleForm.jsx";

/** Renderiza la captura de múltiples representantes. */
export default function RdvUrbCompanyRepresentativesForm(props) {
  return <RdvUrbCompanyPeopleForm {...props} kind="representative" service={rdvUrbCompanyRepresentativeService} />;
}
