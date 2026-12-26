import { useEffect, useState } from "react";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import { rdvUrbCompanyService } from "../services/rdvUrbCompanyService.js";

export default function useRdvUrbCompanyDeletionPreview(id) {
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    rdvUrbCompanyService.deletionPreview(id, controller.signal)
      .then(data => { if (!controller.signal.aborted) setPreview(data); })
      .catch(err => { if (!controller.signal.aborted) setError(rdvUrbApiError(err)); });
    return () => controller.abort();
  }, [id]);
  return { preview, error };
}
