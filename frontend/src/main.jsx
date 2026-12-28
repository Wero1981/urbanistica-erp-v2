import { rdvUrbRegisterPwa } from "./app/rdvUrbRegisterPwa.js"
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import "./styles/index.css"
import RdvUrbApp from "./app/RdvUrbApp.jsx"

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RdvUrbApp />
  </StrictMode>,
)

if (import.meta.env.PROD) {
  rdvUrbRegisterPwa().catch(() => console.warn("Instalación desde el navegador no disponible."));
}
