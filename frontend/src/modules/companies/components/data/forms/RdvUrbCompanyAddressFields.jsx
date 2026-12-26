import { MapPin } from "lucide-react";
import RdvSectionHeading from "../../../../../shared/components/ui/RdvSectionHeading.jsx";
/** Campos del domicilio empresarial, guardados junto a los datos generales. */
import { RdvUrbPostalCodeSelector } from "../../../../locations/index.js";
import RdvFormField from "../../../../../shared/components/ui/RdvFormField.jsx";
import RdvInput from "../../../../../shared/components/ui/RdvInput.jsx";
import RdvTextarea from "../../../../../shared/components/ui/RdvTextarea.jsx";

export default function RdvUrbCompanyAddressFields({ value, onChange, disabled }) {
  function change(event) {
    onChange({ ...value, [event.target.name]: event.target.value });
  }
  return <fieldset disabled={disabled} className="min-w-0 border-b border-border p-2">
    <RdvSectionHeading as="legend" icon={MapPin}>Domicilio empresarial</RdvSectionHeading>
    <div className="rdv-urb-grid rdv-urb-company-address">
      <RdvUrbPostalCodeSelector value={value} onChange={onChange} disabled={disabled} />
      <RdvFormField id="address-street" label="Calle" required>
        <RdvInput id="address-street" name="street" maxLength={200} value={value.street} onChange={change} disabled={disabled} required />
      </RdvFormField>
      <RdvFormField id="address-exterior" label="Número exterior" required>
        <RdvInput id="address-exterior" name="exterior_number" maxLength={20} value={value.exterior_number} onChange={change} disabled={disabled} required />
      </RdvFormField>
      <RdvFormField id="address-interior" label="Número interior">
        <RdvInput id="address-interior" name="interior_number" maxLength={20} value={value.interior_number} onChange={change} disabled={disabled} />
      </RdvFormField>
      <RdvFormField id="address-country" label="País" required>
        <RdvInput id="address-country" name="country" maxLength={100} value={value.country} onChange={change} disabled={disabled} required />
      </RdvFormField>
      <div className="col-span-full">
        <RdvFormField id="address-references" label="Referencias">
          <RdvTextarea id="address-references" name="references" value={value.references} onChange={change} disabled={disabled} rows={5} />
        </RdvFormField>
      </div>
    </div>
  </fieldset>;
}
