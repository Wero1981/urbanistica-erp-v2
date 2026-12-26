import { useRef, useState } from "react";
import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbCanWrite } from "../../../core/permissions/RDV_URB_ROLES.js";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import useRdvUrbCompanyRecords from "./useRdvUrbCompanyRecords.js";
import { rdvUrbCompanyDocumentService } from "../services/rdvUrbCompanyDataService.js";

import { rdvUrbCommitCompanyDocuments } from "../utils/rdvUrbCommitCompanyDocuments.js";

export default function useRdvUrbCompanyDocuments(companyId, representativeId, readOnly, deferred = false, partnerId = null, initialFiles = []) {
  const { user, role } = useRdvUrbAuth();
  const { records, setRecords, loading, error, setError, reload } = useRdvUrbCompanyRecords(companyId, rdvUrbCompanyDocumentService);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(initialFiles);
  const [removals, setRemovals] = useState([]);
  const pendingRef = useRef(initialFiles);
  const removalsRef = useRef([]);

  function discard(type) {
    pendingRef.current = pendingRef.current.filter((item) => item.document_type !== type);
    setPending(pendingRef.current);
  }

  async function commit(relation = {}) {
    await rdvUrbCommitCompanyDocuments({
      companyId, pending: pendingRef.current.map(item => ({ ...item, ...relation })), removals: [...removalsRef.current],
      service: rdvUrbCompanyDocumentService,
      onCreated(item, record) {
        discard(item.document_type);
        setRecords((current) => [...current, record]);
      },
      onRemoved(id) {
        removalsRef.current = removalsRef.current.filter((item) => item !== id);
        setRemovals(removalsRef.current);
        setRecords((current) => current.filter((item) => item.id !== id));
      },
    });
  }

  const canWrite = !readOnly && rdvUrbCanWrite(user.role, "datos");
  const documents = records.filter((record) => (record.representative ?? null) === representativeId && (record.partner ?? null) === partnerId);

  async function upload(file, type, title) {
    if (!file || busy || !canWrite) return;
    if (deferred) {
      const certificate = type === "fiel" || type === "sello";
      if (file.size > 10 * 1024 * 1024 || !(certificate ? /\.cer$/i : /\.(pdf|png|jpe?g)$/i).test(file.name)) {
        setError(certificate ? "Seleccione un certificado .cer de hasta 10 MB." : "Seleccione un PDF, PNG o JPG de hasta 10 MB.");
        return;
      }
      setError("");
      pendingRef.current = [...pendingRef.current.filter((item) => item.document_type !== type), { file, document_type: type, title, representative: representativeId, partner: partnerId }];
      setPending(pendingRef.current);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await rdvUrbCompanyDocumentService.create(companyId, { file, document_type: type, title, representative: representativeId, partner: partnerId });
      await reload();
    } catch (err) { setError(rdvUrbApiError(err)); }
    finally { setBusy(false); }
  }

  async function download(record) {
    setBusy(true);
    setError("");
    try {
      const blob = await rdvUrbCompanyDocumentService.download(companyId, record.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = record.filename || record.title;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { setError(rdvUrbApiError(err)); }
    finally { setBusy(false); }
  }

  async function remove(record) {
    if (!canWrite || role !== "administrador" || busy) return;
    if (deferred) {
      removalsRef.current = removalsRef.current.includes(record.id)
        ? removalsRef.current.filter((id) => id !== record.id) : [...removalsRef.current, record.id];
      setRemovals(removalsRef.current);
      return;
    }
    if (!window.confirm(`¿Dar de baja ${record.title}?`)) return;
    setBusy(true);
    try {
      await rdvUrbCompanyDocumentService.remove(companyId, record.id);
      await reload();
    } catch (err) { setError(rdvUrbApiError(err)); }
    finally { setBusy(false); }
  }

  return { role, canWrite, documents, loading, error, busy, upload, download, remove, pending, removals, discard, commit, reload };
}
