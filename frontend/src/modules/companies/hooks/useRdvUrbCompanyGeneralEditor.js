/** Estado y guardado coordinado de toda la pestaña Datos generales. */
import { useEffect, useRef, useState } from "react";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import { rdvUrbUpdateCompany } from "../services/rdvUrbCompanyService.js";
import { rdvUrbCompanyAddressService } from "../services/rdvUrbCompanyDataService.js";
import useRdvUrbCompanyDocuments from "./useRdvUrbCompanyDocuments.js";

import { rdvUrbSaveCompanyGeneral } from "../utils/rdvUrbSaveCompanyGeneral.js";

const RDV_URB_EMPTY_ADDRESS = {
  address_type: "fiscal", street: "", exterior_number: "", interior_number: "",
  neighborhood: "", postal_code: "", municipality: "", state: "",
  country: "México", references: "", is_primary: true,
};

export default function useRdvUrbCompanyGeneralEditor(company, onSaved) {
  const [form, setForm] = useState(() => Object.fromEntries(
    ["rfc", "tax_regime", "company_type", "name", "trade_name", "economic_activity"].map((key) => [key, company[key] || (key === "company_type" ? "moral" : "")]),
  ));
  const [address, setAddress] = useState(RDV_URB_EMPTY_ADDRESS);
  const addressId = useRef(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [errors, setErrors] = useState({});
  const documents = useRdvUrbCompanyDocuments(company.id, null, false, true);

  useEffect(() => {
    let active = true;
    rdvUrbCompanyAddressService.list(company.id).then((records) => {
      if (!active) return;
      const primary = records.find((item) => item.is_primary) || records.find((item) => item.address_type === "fiscal");
      addressId.current = primary?.id ?? null;
      setAddress(Object.fromEntries(Object.keys(RDV_URB_EMPTY_ADDRESS).map((key) => [key, primary?.[key] ?? RDV_URB_EMPTY_ADDRESS[key]])));
      setLoadError("");
    }).catch((err) => { if (active) setLoadError(rdvUrbApiError(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [company.id, attempt]);

  function retry() {
    setLoading(true);
    setAttempt((value) => value + 1);
  }

  function change(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: name === "rfc" ? value.toUpperCase() : value }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setSuccess("");
  }

  async function save() {
    if (lock.current || loading || loadError || documents.loading || documents.error || !documents.canWrite) return;
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = "Capture la razón social.";
    const pattern = form.company_type === "fisica" ? /^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$/ : /^[A-ZÑ&]{3}\d{6}[A-Z0-9]{3}$/;
    if (!pattern.test(form.rfc.trim())) nextErrors.rfc = "Capture un RFC válido.";
    if (!form.tax_regime) nextErrors.tax_regime = "Seleccione un régimen fiscal.";
    if (!/^\d{5}$/.test(address.postal_code) || ["street", "exterior_number", "neighborhood", "municipality", "state", "country"].some((key) => !address[key]?.trim())) {
      nextErrors.address = "Complete el domicilio y seleccione una colonia válida.";
    }
    setErrors(nextErrors);
    setSuccess("");
    if (Object.keys(nextErrors).length) return;
    lock.current = true;
    setSaving(true);
    setError("");
    let stage = "los datos de la empresa";
    try {
      await rdvUrbSaveCompanyGeneral({
        companyId: company.id,
        form: Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()])),
        address, addressId: addressId.current,
        onAddressSaved: (id) => { addressId.current = id; },
        updateCompany: rdvUrbUpdateCompany,
        addressService: rdvUrbCompanyAddressService,
        commitDocuments: documents.commit,
        onStage: (value) => { stage = value; },
      });
      setSuccess("Todos los datos generales, el domicilio y los adjuntos se guardaron correctamente.");
      try { await onSaved?.(); }
      catch { setError("Los datos se guardaron, pero no fue posible actualizar el nombre en la cabecera. Recargue la ficha."); }
      return true;
    } catch (err) {
      setError(`No se pudo guardar ${stage}: ${rdvUrbApiError(err)} Los cambios ya confirmados se conservan; reintente para completar los pendientes.`);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return { form, change, address, setAddress, loading, loadError, retry, saving, error, success, errors, documents, save };
}
