import { RdvUrbCompanyPartnersForm } from "../../companies/index.js";
import RdvUrbDrawer from "../../../shared/components/workspace/RdvUrbDrawer.jsx";

export default function RdvUrbPartnerPanel(props) {
  return <RdvUrbDrawer label="Registrar socio">
    <RdvUrbCompanyPartnersForm {...props}/>
  </RdvUrbDrawer>;
}
