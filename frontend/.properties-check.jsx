import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RdvUrbAuthContext } from './src/core/auth/contexts/RdvUrbAuthContext.js';
import { RdvUrbCompanyContext } from './src/modules/companies/contexts/RdvUrbCompanyContext.js';
import RdvUrbShortcutProvider from './src/core/navigation/providers/RdvUrbShortcutProvider.jsx';
import { RdvUrbPropertiesPage, RdvUrbPropertyListPage, RdvUrbPropertyFormPage } from './src/modules/properties/index.js';
import { rdvUrbApiClient } from './src/core/http/rdvUrbApiClient.js';
import './src/styles/index.css';
const params=new URLSearchParams(location.search);
window.propertyCalls=[];
const record={id:4,asset:{id:2,name:'Casa Centro',code:'INM-000004',description:'Prueba'},property_type:1,postal_code:'06000',state:'Ciudad de México',municipality:'Cuauhtémoc',neighborhood:'Centro',street:'Reforma',exterior_number:'100',interior_number:'',land_area:'100.00',construction_area:'80.00',levels:1,physical_details:{bedrooms:2}};
rdvUrbApiClient.defaults.adapter=async config=>{
 window.propertyCalls.push({method:config.method,url:config.url,company:config.headers['X-Company-ID'],body:config.data});
 let data;
 if(config.url.includes('locations'))data={state:'Ciudad de México',municipality:'Cuauhtémoc',settlements:[{name:'Centro'}]};
 else {
  if(config.headers['X-Company-ID']!=='7') throw new Error('Falta empresa explícita');
  if(config.url.endsWith('/types/'))data=[{id:1,name:'Casa'}];
  else if(config.method==='patch'||config.method==='post')data={...record,...JSON.parse(config.data),id:4,asset:{...record.asset,...JSON.parse(config.data).asset}};
  else if(config.url.endsWith('/4/'))data=record;
  else data=[record];
 }
 return {data,status:200,statusText:'OK',config,headers:{}};
};
createRoot(document.getElementById('root')).render(<RdvUrbAuthContext.Provider value={{role:params.get('role')||'administrador'}}><RdvUrbCompanyContext.Provider value={{activeCompany:{id:7,name:'Empresa de prueba'}}}><RdvUrbShortcutProvider><MemoryRouter initialEntries={[params.get('path')||'/propiedades']}><div className="mx-auto max-w-6xl p-6"><Routes>
<Route path="/propiedades" element={<RdvUrbPropertiesPage/>}/>
<Route path="/propiedades/inmuebles" element={<RdvUrbPropertyListPage/>}/>
<Route path="/propiedades/inmuebles/nuevo" element={<RdvUrbPropertyFormPage/>}/>
<Route path="/propiedades/inmuebles/:id/editar" element={<RdvUrbPropertyFormPage/>}/>
<Route path="/propiedades/inmuebles/:id" element={<RdvUrbPropertyFormPage readOnly/>}/>
<Route path="/propiedades/vehiculos" element={<RdvUrbPropertyListPage category="vehicle"/>}/>
<Route path="/propiedades/vehiculos/nuevo" element={<RdvUrbPropertyFormPage category="vehicle"/>}/>
<Route path="/propiedades/vehiculos/:id" element={<RdvUrbPropertyFormPage category="vehicle" readOnly/>}/>
</Routes></div></MemoryRouter></RdvUrbShortcutProvider></RdvUrbCompanyContext.Provider></RdvUrbAuthContext.Provider>);
