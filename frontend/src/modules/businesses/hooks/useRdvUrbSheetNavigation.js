import useRdvUrbPendingChanges from "../../../shared/hooks/useRdvUrbPendingChanges.js";
import { useContext,useEffect } from "react";
import { RdvUrbShortcutContext } from "../../../core/navigation/contexts/RdvUrbShortcutContext.js";
import { RDV_URB_SHORTCUT_PRIORITIES } from "../../../core/navigation/constants/RDV_URB_SHORTCUT_PRIORITIES.js";

export default function useRdvUrbSheetNavigation({enabled,dirty,busy,create}) {
  const {registerShortcut}=useContext(RdvUrbShortcutContext);
  useEffect(()=>{
    if(!enabled) return;
    const releases=Object.entries({P:"partners",I:"income",G:"expense"}).map(([key,tab])=>
      registerShortcut({id:"business.new."+tab,keys:"Alt+"+key,allowInEditable:true,
        priority:RDV_URB_SHORTCUT_PRIORITIES.FORM,handler:()=>create(tab)}));
    return ()=>releases.forEach(release=>release());
  },[enabled,create,registerShortcut]);

  return useRdvUrbPendingChanges(dirty,busy);
}
