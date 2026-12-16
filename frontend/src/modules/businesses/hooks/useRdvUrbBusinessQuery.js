import { useEffect, useState } from "react";
import { rdvUrbBusinessApiError } from "../services/rdvUrbBusinessService.js";

const initialState = { data: null, loading: true, error: "" };

export default function useRdvUrbBusinessQuery(loader) {
  const [state, setState] = useState(initialState);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    loader().then((data) => {
      if (active) setState({ data, loading: false, error: "" });
    }).catch((error) => {
      if (active) setState(current => ({
        ...current, loading: false, error: rdvUrbBusinessApiError(error),
      }));
    });
    return () => { active = false; };
  }, [loader, version]);

  function reload() {
    setState(initialState);
    setVersion(value => value + 1);
  }

  // Mantener la tabla montada mientras se sincroniza el registro confirmado.
  function refresh(update) {
    setState(current => ({
      data: update && current.data ? update(current.data) : current.data,
      loading: true, error: "",
    }));
    setVersion(value => value + 1);
  }
  return { ...state, reload, refresh };
}
