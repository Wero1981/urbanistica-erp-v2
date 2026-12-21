/** Domicilio reutilizable respaldado por el catálogo SEPOMEX. */

import RdvUrbPostalCodeSelector from "./RdvUrbPostalCodeSelector.jsx";
import RdvFormField from "../../../shared/components/ui/RdvFormField.jsx";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";

/**
 * Captura un domicilio sin mapas ni coordenadas.
 *
 * @param {Object} props
 * @param {Object} props.value - Valores actuales.
 * @param {(value: Object) => void} props.onChange - Actualiza el domicilio.
 * @param {boolean} [props.disabled] - Deshabilita la captura.
 */
export default function RdvUrbAddressForm({ value, onChange, disabled = false }) {
  function change(event) {
    const { name, value: fieldValue } = event.target;
    onChange({ ...value, [name]: fieldValue });
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 p-5">
      <header>
        <h3 className="font-semibold text-slate-900">Domicilio</h3>
        <p className="mt-1 text-sm text-slate-500">
          El código postal completa estado, municipio y colonias disponibles.
        </p>
      </header>

      <div className="grid gap-5 md:grid-cols-2">
        <RdvUrbPostalCodeSelector required={false} value={value} onChange={onChange} disabled={disabled} />

        <div className="md:col-span-2">
          <RdvFormField id="property-street" label="Calle">
            <RdvInput id="property-street" name="street" maxLength={200} value={value.street ?? ""} onChange={change} disabled={disabled} />
          </RdvFormField>
        </div>
        <RdvFormField id="property-exterior-number" label="Número exterior">
          <RdvInput id="property-exterior-number" name="exterior_number" maxLength={30} value={value.exterior_number ?? ""} onChange={change} disabled={disabled} />
        </RdvFormField>
        <RdvFormField id="property-interior-number" label="Número interior">
          <RdvInput id="property-interior-number" name="interior_number" maxLength={30} value={value.interior_number ?? ""} onChange={change} disabled={disabled} />
        </RdvFormField>
      </div>
    </section>
  );
}
