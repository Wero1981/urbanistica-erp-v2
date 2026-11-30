/** Administra la búsqueda SEPOMEX y la selección de asentamientos. */

import { useEffect, useRef, useState } from "react";
import { rdvUrbLocationService } from "../services/rdvUrbLocationService.js";
import { rdvUrbNormalizeSettlementName } from "../utils/rdvUrbNormalizeSettlementName.js";

export default function useRdvUrbPostalCode(value, onChange) {
  const postalCode = value.postal_code ?? "";
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    valueRef.current = value;
    onChangeRef.current = onChange;
  }, [value, onChange]);

  useEffect(() => {
    if (!/^\d{5}$/.test(postalCode)) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const data = await rdvUrbLocationService.getByPostalCode(postalCode, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        const options = Array.isArray(data.settlements) ? data.settlements : [];
        setSettlements(options);
        const current = valueRef.current;
        const found = options.find(
          (item) => rdvUrbNormalizeSettlementName(item.name) === rdvUrbNormalizeSettlementName(current.neighborhood),
        );
        onChangeRef.current({
          ...current,
          state: data.state ?? "",
          municipality: data.municipality ?? "",
          neighborhood: found?.name ?? (options.length === 1 ? options[0].name : ""),
        });
      } catch (requestError) {
        if (controller.signal.aborted || requestError.code === "ERR_CANCELED") return;
        setSettlements([]);
        setError(requestError.response?.status === 404
          ? "Código postal no encontrado."
          : "No fue posible consultar el código postal.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [postalCode]);

  function changePostalCode(event) {
    const code = event.target.value.replace(/\D/g, "").slice(0, 5);
    setSettlements([]);
    setError("");
    onChange({
      ...value,
      postal_code: code,
      state: "",
      municipality: "",
      neighborhood: "",
    });
  }

  const options = [{ value: "", label: loading ? "Consultando..." : "Seleccione una colonia" }];
  if (value.neighborhood && !settlements.some((item) => item.name === value.neighborhood)) {
    options.push({ value: value.neighborhood, label: `${value.neighborhood} (guardada)` });
  }
  options.push(...settlements.map((item) => ({
    value: item.name,
    label: item.type ? `${item.name} (${item.type})` : item.name,
  })));

  return { postalCode, settlements, loading, error, options, changePostalCode };
}
