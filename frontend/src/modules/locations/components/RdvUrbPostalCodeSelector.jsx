/** Selector de domicilio respaldado por el catálogo SEPOMEX. */

import RdvFormField from "../../../shared/components/ui/RdvFormField.jsx";
import RdvMaskedInput from "../../../shared/components/ui/RdvMaskedInput.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import useRdvUrbPostalCode from "../hooks/useRdvUrbPostalCode.js";

/**
 * Completa estado, municipio y colonia a partir del código postal.
 *
 * @param {Object} props
 * @param {Object} props.value - Domicilio actual.
 * @param {(value: Object) => void} props.onChange - Actualiza el domicilio.
 * @param {boolean} [props.disabled] - Deshabilita los controles.
 */
export default function RdvUrbPostalCodeSelector({ value, onChange, disabled = false, required = true }) {
  const { postalCode, settlements, loading, error, options, changePostalCode } = useRdvUrbPostalCode(value, onChange);

  return (
    <>
      <RdvFormField id="address-postal-code" label="Código postal" required={required} error={error}>
        <RdvMaskedInput
          id="address-postal-code"
          name="postal_code"
          value={postalCode}
          onChange={changePostalCode}
          inputMode="numeric"
          maxLength={5}
          disabled={disabled}
          required={required}
        />
      </RdvFormField>
      <RdvFormField id="address-state" label="Estado" required={required}>
        <RdvMaskedInput id="address-state" name="state" value={value.state ?? ""} readOnly required={required} />
      </RdvFormField>
      <RdvFormField id="address-municipality" label="Municipio" required={required}>
        <RdvMaskedInput id="address-municipality" name="municipality" value={value.municipality ?? ""} readOnly required={required} />
      </RdvFormField>
      <RdvFormField id="address-neighborhood" label="Colonia / asentamiento" required={required}>
        <RdvSelect
          id="address-neighborhood"
          name="neighborhood"
          value={value.neighborhood ?? ""}
          onChange={(event) => onChange({ ...value, neighborhood: event.target.value })}
          options={options}
          disabled={disabled || loading || settlements.length === 0}
          required={required}
        />
      </RdvFormField>
    </>
  );
}
