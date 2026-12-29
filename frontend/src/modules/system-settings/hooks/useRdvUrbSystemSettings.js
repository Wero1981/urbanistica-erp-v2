import { useEffect, useState } from "react";
import { rdvUrbSystemSettingsService as api } from "../services/rdvUrbSystemSettingsService.js";

export default function useRdvUrbSystemSettings() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api.get(signal).then(result => {
      if (!signal.aborted) setData(result);
    }).catch(() => {
      if (!signal.aborted) {
        setData(null);
        setMessage("No se pudo consultar la configuración.");
      }
    }).finally(() => { if (!signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [revision]);

  function reload() {
    setMessage("");
    setBusy(true);
    setRevision(value => value + 1);
  }

  async function rename(name) {
    setBusy(true);
    setMessage("");
    try {
      const saved = await api.rename(name);
      setData({ ...data, general: { ...data.general, ...saved } });
      setMessage("Nombre guardado.");
    } catch {
      setMessage("No se pudo guardar el nombre de instalación.");
    } finally {
      setBusy(false);
    }
  }
  async function download() {
    setBusy(true);
    setMessage("");
    try {
      const file = await api.certificate();
      if (file.type !== "application/x-x509-ca-cert") throw new Error();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = "Urbanistica-CA.crt";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
      setMessage("No se pudo descargar el certificado público.");
    } finally {
      setBusy(false);
    }
  }
  return { data, busy, message, reload, rename, download };
}
