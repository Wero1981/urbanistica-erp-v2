import { useEffect, useRef, useState } from "react";
import { rdvUrbBusinessApiError } from "../services/rdvUrbBusinessService.js";

export default function useRdvUrbBusinessMutation() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  async function run(operation, onSuccess) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const result = await operation();
      if (mounted.current) onSuccess?.(result);
    } catch (err) { if (mounted.current) setError(rdvUrbBusinessApiError(err)); }
    finally { lock.current = false; if (mounted.current) setBusy(false); }
  }
  return { busy, error, run };
}
