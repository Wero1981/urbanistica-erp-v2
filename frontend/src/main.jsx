import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import "./styles/index.css"
import RdvUrbApp from "./app/RdvUrbApp.jsx"

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RdvUrbApp />
  </StrictMode>,
)
