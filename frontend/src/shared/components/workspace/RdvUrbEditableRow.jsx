import { useLayoutEffect,useRef } from "react";
import RdvUrbRowActions from "./RdvUrbRowActions.jsx";

export default function RdvUrbEditableRow({children,onCancel,saveDisabled}) {
  const ref=useRef(null);
  useLayoutEffect(()=>{
    ref.current.querySelector("input:not(:disabled)")?.focus();
    ref.current.scrollIntoView({block:"center",inline:"start"});
  },[]);
  return <tr ref={ref} className="bg-blue-50">
    {children}
    <td className="sticky right-0 bg-blue-50">
      <RdvUrbRowActions onCancel={onCancel} saveDisabled={saveDisabled}/>
    </td>
  </tr>;
}
