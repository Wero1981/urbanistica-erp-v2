import { useCallback, useEffect } from "react";

export default function useRdvUrbPendingChanges(dirty, busy = false) {
  const canLeave=useCallback(()=>{
    return !busy && (!dirty || window.confirm("¿Descartar los cambios sin guardar?"));
  },[busy,dirty]);
  useEffect(()=>{
    if(!dirty && !busy)return;
    function unload(event){event.preventDefault();event.returnValue=true;}
    function guard(event){
      if(event.type==="click" && (!event.target.closest('a[href],button[data-company-navigation],button[title="Cerrar sesión"]') || ((event.ctrlKey || event.metaKey) && event.target.closest("a[href]"))))return;
      if(event.type==="navigate" && (event.navigationType!=="traverse" || !event.cancelable || !event.destination.sameDocument))return;
      if(!canLeave()){
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener("beforeunload",unload);
    window.navigation?.addEventListener("navigate",guard);
    document.addEventListener("click",guard,true);
    return ()=>{
      window.removeEventListener("beforeunload",unload);
      window.navigation?.removeEventListener("navigate",guard);
      document.removeEventListener("click",guard,true);
    };
  },[dirty,busy,canLeave]);
  return canLeave;
}
