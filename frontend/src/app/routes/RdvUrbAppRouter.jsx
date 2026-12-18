/**
 * Configuración principal de rutas de Urbanística ERP V2.
 *
 * Define la navegación entre:
 * - Autenticación.
 * - Selección de empresas.
 * - Creación de empresas.
 * - Dashboard.
 * - Módulos empresariales.
 *
 * Las rutas están protegidas según:
 * 1. La autenticación del usuario.
 * 2. La selección de una empresa activa.
 * 3. Los permisos del rol global.
 *
 * @module routes/AppRouter
 */

import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router-dom";

import { useRdvUrbAuth } from "../../core/auth/hooks/useRdvUrbAuth.js";
import { useRdvUrbCompany, RdvUrbCompanyProvider, RdvUrbSelectCompanyPage, RdvUrbCreateCompanyPage, RdvUrbCompanyDataPage, RdvUrbCompanyDataEditPage, RdvUrbPartnerPage } from "../../modules/companies/index.js";

import RdvUrbAppLayout from "../layouts/RdvUrbAppLayout.jsx";

import RdvUrbLoginPage from "../../core/auth/pages/RdvUrbLoginPage.jsx";

import { RdvUrbBusinessPage, RdvUrbRelatedBusinesses } from "../../modules/businesses/index.js";

import DashboardPage from "../../pages/dashboard/DashboardPage.jsx";
import { RdvUrbGlobalRolesPage } from "../../modules/roles/index.js";
import ModulePlaceholder from "../../pages/ModulePlaceholder.jsx";

import { RDV_URB_NAVIGATION } from "../config/RDV_URB_NAVIGATION.js";
import { rdvUrbCanAccess, rdvUrbCanWrite } from "../../core/permissions/RDV_URB_ROLES.js";

/*import para propiedades*/
import {
  RdvUrbPropertiesPage,
  RdvUrbPropertyListPage,
  RdvUrbPropertyFormPage,
} from "../../modules/properties/index.js";

/**
 * Protege las rutas que requieren autenticación.
 *
 * Si existe una sesión válida, proporciona el contexto
 * de empresas a las rutas descendientes.
 *
 * Si el usuario no está autenticado, lo redirige al login.
 *
 * @returns {import("react").JSX.Element}
 */
function RdvUrbSessionRoute() {
  const { user, isLoading } = useRdvUrbAuth();

  if (isLoading) {
    return (
      <p role="status" className="p-8">
        Validando sesión...
      </p>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <RdvUrbCompanyProvider key={user.id}>
      <Outlet />
    </RdvUrbCompanyProvider>
  );
}

/**
 * Protege las rutas que requieren una empresa activa.
 *
 * La empresa seleccionada determina el contexto
 * de información de los módulos empresariales.
 *
 * @returns {import("react").JSX.Element}
 */
function RdvUrbCompanyRoute() {
  const { activeCompany, loading } = useRdvUrbCompany();

  if (loading) {
    return (
      <p role="status" className="p-8">
        Validando empresa...
      </p>
    );
  }

  if (!activeCompany) {
    return <Navigate to="/seleccionar-empresa" replace />;
  }

  return <RdvUrbAppLayout key={activeCompany.id} />;
}

/**
 * Valida el acceso a un módulo según el rol global.
 *
 * @param {Object} props - Propiedades del componente.
 * @param {Object} props.item - Configuración del módulo.
 * @param {string} props.item.key - Identificador del módulo.
 * @param {string} props.item.label - Nombre visible del módulo.
 *
 * @returns {import("react").JSX.Element}
 */
function RdvUrbModuleRoute({ item }) {
  const { role } = useRdvUrbAuth();

  if (!rdvUrbCanAccess(role, item.key)) {
    return (
      <section role="alert" className="p-8">
        <h1 className="text-2xl font-semibold">
          Acceso no autorizado
        </h1>

        <p className="mt-3">
          Su rol global no permite acceder a este módulo.
        </p>
      </section>
    );
  }

  if (item.key === "negocios") return <RdvUrbBusinessPage />;

  if (item.key === "roles") {
    return <RdvUrbGlobalRolesPage />;
  }

  if (item.key === "datos") {
    return <RdvUrbCompanyDataPage />;
  }

  if (item.key === "propiedades") {
    return <RdvUrbPropertiesPage />;
  }



  return <ModulePlaceholder title={item.label} />;
}

/**
 * Muestra el selector de empresas.
 *
 * Espera a que CompanyProvider termine de recuperar
 * la información de la empresa activa.
 *
 * @returns {import("react").JSX.Element}
 */
function RdvUrbSelectCompanyRoute() {
  const { loading } = useRdvUrbCompany();

  if (loading) {
    return (
      <p role="status" className="p-8">
        Validando empresa...
      </p>
    );
  }

  return <RdvUrbSelectCompanyPage />;
}

/**
 * Protege el formulario de creación de empresas.
 *
 * Solo los roles administrador y capturista
 * pueden acceder a esta pantalla.
 *
 * @returns {import("react").JSX.Element}
 */
function RdvUrbCreateCompanyRoute() {
  const { role } = useRdvUrbAuth();
  const { loading } = useRdvUrbCompany();

  if (loading) {
    return (
      <p role="status" className="p-8">
        Validando empresa...
      </p>
    );
  }

  const allowedRoles = ["administrador", "capturista"];

  if (!allowedRoles.includes(role)) {
    return (
      <section role="alert" className="p-8">
        <h1 className="text-2xl font-semibold">
          Acceso no autorizado
        </h1>

        <p className="mt-3">
          No tiene permisos para registrar empresas.
        </p>
      </section>
    );
  }

  return <RdvUrbCreateCompanyPage />;
}

/**
 * Controla el acceso a la pantalla de login.
 *
 * Si el usuario ya está autenticado, lo envía
 * a la selección de empresas.
 *
 * @returns {import("react").JSX.Element}
 */
function RdvUrbLoginRoute() {
  const { user, isLoading } = useRdvUrbAuth();

  if (isLoading) {
    return (
      <p role="status" className="p-8">
        Validando sesión...
      </p>
    );
  }

  if (user) {
    return <Navigate to="/seleccionar-empresa" replace />;
  }

  return <RdvUrbLoginPage />;
}

/**
 * Protege la ruta de edicion empresarial.
 *
 * @retuns {import("react").JSX.Element}
 */

function RdvUrbCompanyDataEditRoute() {
  const { role } = useRdvUrbAuth();

  if (!rdvUrbCanWrite(role)) {
    return <Navigate to="/datos" replace />;
  }

  return <RdvUrbCompanyDataEditPage />;
}

/** Protege el alta y edición de inmuebles para roles de escritura. */
function RdvUrbPropertyWriteRoute({ category = "property" }) {
  const { role } = useRdvUrbAuth();

  if (!rdvUrbCanWrite(role)) {
    return <Navigate to={`/propiedades/${category === "vehicle" ? "vehiculos" : "inmuebles"}`} replace />;
  }

  return <RdvUrbPropertyFormPage category={category} />;
}

/**
 * Enrutador principal de Urbanística ERP V2.
 *
 * Flujo:
 *
 * Login
 *   └── Selección de empresas
 *         ├── Crear empresa
 *         └── Seleccionar empresa
 *               └── Dashboard
 *                     └── Módulos empresariales
 *
 * @returns {import("react").JSX.Element}
 */
export default function RdvUrbAppRouter() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Autenticación */}
        <Route
          path="/login"
          element={<RdvUrbLoginRoute />}
        />

        {/* Rutas que requieren sesión */}
        <Route element={<RdvUrbSessionRoute />}>

          {/* Selección de empresas */}
          <Route
            path="/seleccionar-empresa"
            element={<RdvUrbSelectCompanyRoute />}
          />

          {/* Creación de empresas */}
          <Route
            path="/crear-empresa"
            element={<RdvUrbCreateCompanyRoute />}
          />

          {/* Rutas que requieren empresa activa */}
          <Route element={<RdvUrbCompanyRoute />}>

            <Route
              path="/dashboard"
              element={<DashboardPage />}
            />
            {/* Ficha empresarial */}
            <Route
              path="/datos"
              element={<RdvUrbCompanyDataPage />}
            />

            {/* Edición empresarial */}
            <Route
              path="/datos/editar"
              element={<RdvUrbCompanyDataEditRoute />}
            />

            <Route
              path="/propiedades/inmuebles"
              element={<RdvUrbPropertyListPage />}
            />
            <Route
              path="/propiedades/inmuebles/nuevo"
              element={<RdvUrbPropertyWriteRoute />}
            />
            <Route
              path="/propiedades/inmuebles/:id/editar"
              element={<RdvUrbPropertyWriteRoute />}
            />

            <Route path="/datos/socios/:id" element={<RdvUrbPartnerPage><RdvUrbRelatedBusinesses partner /></RdvUrbPartnerPage>} />
            <Route path="/negocios/nuevo" element={<Navigate to="/negocios" replace state={{ newBusiness: true }} />} />
            <Route path="/negocios/:id" element={<RdvUrbBusinessPage />} />
            <Route path="/propiedades/inmuebles/:id" element={<RdvUrbPropertyFormPage readOnly><RdvUrbRelatedBusinesses /></RdvUrbPropertyFormPage>} />
            <Route path="/propiedades/vehiculos" element={<RdvUrbPropertyListPage category="vehicle" />} />
            <Route path="/propiedades/vehiculos/nuevo" element={<RdvUrbPropertyWriteRoute category="vehicle" />} />
            <Route path="/propiedades/vehiculos/:id/editar" element={<RdvUrbPropertyWriteRoute category="vehicle" />} />
            <Route path="/propiedades/vehiculos/:id" element={<RdvUrbPropertyFormPage category="vehicle" readOnly />} />


            {/* Módulos configurados en navigation.js */}
            {RDV_URB_NAVIGATION
              .filter(
                (item) =>
                  item.key !== "dashboard" &&
                  item.key !== "datos"
              )
              .map((item) => (
                <Route
                  key={item.key}
                  path={`/${item.key}`}
                  element={<RdvUrbModuleRoute item={item} />}
                />
              ))}

            {/* Ruta empresarial no encontrada */}
            <Route
              path="*"
              element={<Navigate to="/dashboard" replace />}
            />

          </Route>

        </Route>

        {/* Ruta pública no encontrada */}
        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}
