import { useId, useState } from "react";

const normalize = text => text.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();

export default function RdvUrbCombobox({options,value,onChange,label,onCreate,createLabel,...props}) {
  const id = useId();
  const [search,setSearch] = useState(null);
  const [index,setIndex] = useState(-1);
  const selected = options.find(item=>item.id===value);
  const matches = options.filter(item=>normalize(item.name).includes(normalize(search??"")));
  if(onCreate) matches.push({id:"create",name:createLabel});
  const open = search!==null;
  function choose(item){
    if(item.id==="create") onCreate();
    else onChange(item.id);
    setSearch(null);
    setIndex(-1);
  }
  function move(next){
    setIndex(next);
    document.getElementById(id+next)?.scrollIntoView({block:"nearest"});
  }
  return <div className="relative min-w-0 flex-1">
    <input {...props} role="combobox" aria-label={label} autoComplete="off" required
      aria-autocomplete="list" aria-expanded={open} aria-controls={id}
      aria-activedescendant={open && matches[index]?id+index:undefined}
      placeholder={"Buscar "+label.toLowerCase()} className="w-full"
      value={search??selected?.name??""} pattern={selected ? undefined : "(?!)"}
      title="Seleccione una opción de la lista"
      onFocus={event=>{event.target.select();setSearch(selected?.name??"");}}
      onClick={()=>{if(!open)setSearch(selected?.name??"");}}
      onBlur={()=>{setSearch(null);setIndex(-1);}}
      onChange={event=>{setSearch(event.target.value);setIndex(0);onChange(null);}}
      onKeyDown={event=>{
        if(event.ctrlKey || event.altKey || event.isComposing) return;
        if(["ArrowDown","ArrowUp"].includes(event.key)){
          event.preventDefault();
          if(!open)setSearch("");
          if(matches.length)move(event.key==="ArrowDown"?(index+1)%matches.length:index<=0?matches.length-1:index-1);
        }else if(open && event.key==="Enter"){
          event.preventDefault();
          if(matches[index])choose(matches[index]);
        }else if(open && event.key==="Escape"){
          event.stopPropagation();
          setSearch(null);
          setIndex(-1);
        }
      }}/>
    {open && <ul role="listbox" id={id} className="absolute z-20 max-h-44 w-full overflow-auto border border-border bg-surface">
      {!matches.length && <li className="p-2">Sin coincidencias</li>}
      {matches.map((item,i)=><li role="option" key={item.id} id={id+i} aria-selected={i===index}
        className={"cursor-pointer whitespace-normal px-2 py-1 hover:bg-blue-50 aria-selected:bg-blue-100 "+(item.id==="create"?"border-t border-border font-semibold text-primary":"")}
        onMouseDown={event=>event.preventDefault()} onClick={()=>choose(item)}>{item.name}</li>)}
    </ul>}
  </div>;
}
