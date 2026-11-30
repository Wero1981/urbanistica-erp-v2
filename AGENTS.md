# Frontend Urbanística ERP V2

- Arquitectura por dominio en `frontend/src`: `app` compone inicialización, providers y rutas globales; `core` centraliza HTTP, autenticación y permisos; `shared` contiene UI y recursos reutilizables; `assets` y `styles` contienen recursos visuales.
- ARQ-002/003/004: Companies reside en `modules/companies`, Locations (domicilios y SEPOMEX) en `modules/locations` y Properties en `modules/properties`; consumidores externos usan su `index.js` y los internos rutas directas para evitar ciclos. Conservar los demás dominios en sus ubicaciones actuales hasta que se solicite migrarlos a `modules/<domain>`. Cada módulo puede tener components, pages, services, hooks, contexts, config, constants, routes, validations, mappers, utils, tests e index.js según necesidad; no crear carpetas vacías.
- Separar presentación, estado y acceso a API. No realizar HTTP directo desde componentes: usar servicios con el cliente central. Evitar ciclos; `core` y `shared` no dependen de módulos de negocio ni de `app`.
- RDev específico: componentes/clases/contextos/providers `RdvUrbCompanyForm`, `RdvUrbCompanyService`, `RdvUrbCompanyContext`, `RdvUrbCompanyProvider`; funciones/servicios/variables de dominio `rdvUrbGetCompanies`, `rdvUrbCompanyService`, `rdvUrbCompanyStatus`; hooks `useRdvUrbCompanies`; constantes `RDV_URB_COMPANY_STATUS`; CSS `rdv-urb-company-card`.
- RDev genérico: `RdvButton`, `rdvFormatDate`, `useRdvPagination`, `RDV_DEFAULT_PAGE_SIZE`, CSS `rdv-button`. Los archivos corresponden a su exportación principal. Aplicar nombres solo al código reorganizado y actualizar sus consumidores.
- Excepciones: convenciones obligatorias de frameworks, variables locales simples, métodos internos, props estándar de React, campos/contratos API, Tailwind y configuración convencional.
- Mantener JavaScript/JSX, identificadores en inglés e interfaz/comentarios en español. Conservar diseño, comportamiento, JWT, `X-Company-ID`, contexto de empresa y roles. No modificar backend/endpoints, duplicar componentes, instalar dependencias ni ampliar el alcance funcional del Excel.
- Validar con `npm run lint` y `npm run build` desde `frontend`; comprobar imports y dependencias circulares. No realizar commits ni generar documentación adicional.
- ARQ-005: Roles reside en `modules/roles` y expone su
  interfaz pública mediante `index.js`. Los permisos
  transversales permanecen en `core/permissions`.
  Users conserva su comportamiento actual hasta que
  se implemente su módulo.
