import { useEffect, useState } from "react";
import { rdvUrbBusinessApiError } from "../services/rdvUrbBusinessService.js";

export default function useRdvUrbBusinessQuery(loader) {
  const [state, setState] = useState({ data: null, loading: true, error: "" });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    loader().then((data) => { if (active) setState({ data, loading: false, error: "" }); })
      .catch((error) => { if (active) setState({ data: null, loading: false, error: rdvUrbBusinessApiError(error) }); });
    return () => { active = false; };
  }, [loader, version]);
  function reload() { setState({ data: null, loading: true, error: "" }); setVersion((value) => value + 1); }
  return { ...state, reload };
}
