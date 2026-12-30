import RdvUrbHeartbeat from "../components/RdvUrbHeartbeat.jsx";
/**
 * Configuración principal de rutas de Urbanística ERP V2.
 *
 * Define la navegación entre:
 * - Autenticación.
 * - Selección de empresas.
 * - Creación de empresas.
 * - Datos y reportes.
 * - Módulos empresariales.
 *
 * Las rutas están protegidas según:
 * 1. La autenticación del usuario.
 * 2. La selección de una empresa activa.
 * 3. Los permisos del rol global.
 *
 * @module routes/AppRouter
 */

import { useEffect, lazy, Suspense } from "react";
import RdvUrbAccessPage from "../pages/RdvUrbAccessPage.jsx";
import {
  BrowserRouter,
  useNavigate,
  useParams,
  useLocation,
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router-dom";

import { useRdvUrbAuth } from "../../core/auth/hooks/useRdvUrbAuth.js";
import { useRdvUrbCompany, RdvUrbCompanyProvider, RdvUrbSelectCompanyPage, RdvUrbCreateCompanyPage, RdvUrbCompanyDataPage, RdvUrbCompanyDataEditPage, RdvUrbPartnerPage } from "../../modules/companies/index.js";

import RdvUrbDeniedAccess from "../components/RdvUrbDeniedAccess.jsx";
import RdvUrbNavigationAudit from "../components/RdvUrbNavigationAudit.jsx";
import RdvUrbAppLayout from "../layouts/RdvUrbAppLayout.jsx";

import RdvUrbLoginPage from "../../core/auth/pages/RdvUrbLoginPage.jsx";




import RdvUrbTopbar from "../components/RdvUrbTopbar.jsx";
import { RdvUrbCatalogPage } from "../../modules/catalogs/index.js";
import { RdvUrbNotificationsPage, RdvUrbNotificationSettingsPage } from "../../modules/notifications/index.js";
import RdvUrbAdministrationLayout from "../layouts/RdvUrbAdministrationLayout.jsx";
import useRdvUrbGlobalNavigation from "../hooks/useRdvUrbGlobalNavigation.js";
import { RdvUrbAudit } from "../../modules/audit/index.js";
import { RdvUrbSystemSettingsPage } from "../../modules/system-settings/index.js";
import RdvUrbAdministrationPage from "../pages/RdvUrbAdministrationPage.jsx";
import ModulePlaceholder from "../../pages/ModulePlaceholder.jsx";

import { RDV_URB_NAVIGATION } from "../config/RDV_URB_NAVIGATION.js";
import { rdvUrbCanAccess, rdvUrbCanWrite } from "../../core/permissions/RDV_URB_ROLES.js";

/*import para propiedades*/
import {
  RdvUrbPropertiesPage,
  RdvUrbPropertyListPage,
  RdvUrbPropertyFormPage,
} from "../../modules/properties/index.js";

const loadBusiness = () => import("../../modules/businesses/index.js");
const RdvUrbBusinessPage = lazy(() => loadBusiness().then(module => ({ default: module.RdvUrbBusinessPage })));
const RdvUrbRelatedBusinesses = lazy(() => loadBusiness().then(module => ({ default: module.RdvUrbRelatedBusinesses })));
const RdvUrbReportsPage = lazy(() => import("../../modules/reports/index.js").then(module => ({ default: module.RdvUrbReportsPage })));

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
      <RdvUrbHeartbeat/>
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
  const { user } = useRdvUrbAuth();
  const { pathname, state } = useLocation();
  const { id } = useParams();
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

  const module = pathname.split("/")[1].toLowerCase();
  const key = module === "dashboard" ? "reportes" : module;
  if (!rdvUrbCanAccess(user.role, key)) {
    if (state?.companyEntry && pathname === "/datos") {
      const first = RDV_URB_NAVIGATION.find(item => rdvUrbCanAccess(user.role, item.key));
      return first ? <Navigate to={`/${first.key}`} replace/> : <RdvUrbAccessPage status={403}/>;
    }
    return <RdvUrbDeniedAccess/>;
  }
  if (id && !/^[1-9]\d*$/.test(id)) return <RdvUrbAccessPage status={400}/>;
  const section = pathname.split("/")[2]?.toLowerCase();
  const destination = key === "propiedades" && ["vehiculos", "inmuebles"].includes(section)
    ? section : key;
  return <>
    <RdvUrbNavigationAudit destination={destination} companyId={activeCompany.id}/>
    <RdvUrbAppLayout key={activeCompany.id} />
  </>;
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
  if (item.key === "finanzas") return <RdvUrbBusinessPage financeOnly/>;

  if (item.key === "negocios") return <RdvUrbBusinessPage />;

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

  return <><RdvUrbTopbar/><RdvUrbSelectCompanyPage/></>;
}

/** La administración depende de la sesión y del rol global, no de una empresa. */
function RdvUrbAdministrationRoute() {
  const { role } = useRdvUrbAuth();
  if (!rdvUrbCanAccess(role, "administracion")) return <RdvUrbDeniedAccess/>;
  return <>
    <RdvUrbNavigationAudit destination="administracion"/>
    <RdvUrbAdministrationLayout/>
  </>;
}

function RdvUrbGlobalRoute() {
  const { loading } = useRdvUrbCompany();
  if (loading) return <p role="status">Validando sesión…</p>;
  return <><RdvUrbTopbar/><Outlet/></>;
}

function RdvUrbNotificationsRoute() {
  const { back, adminState } = useRdvUrbGlobalNavigation();
  return <main id="main-content"><RdvUrbNotificationsPage back={back} adminState={adminState}/></main>;
}

/**
 * Protege el formulario de creación de empresas.
 *
 * Requiere permiso de captura en Datos.
 *
 * @returns {import("react").JSX.Element}
 */
function RdvUrbCreateCompanyRoute() {
  const { user } = useRdvUrbAuth();
  const { loading } = useRdvUrbCompany();

  if (loading) {
    return (
      <p role="status" className="p-8">
        Validando empresa...
      </p>
    );
  }

  if (!rdvUrbCanWrite(user.role, "datos")) {
    return <RdvUrbDeniedAccess/>;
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
  const { user } = useRdvUrbAuth();

  if (!rdvUrbCanWrite(user.role, "datos")) {
    return <RdvUrbDeniedAccess/>;
  }

  return <RdvUrbCompanyDataEditPage />;
}

function RdvUrbNewBusinessRoute() {
  const { user } = useRdvUrbAuth();
  return rdvUrbCanWrite(user.role, "negocios")
    ? <Navigate to="/negocios" replace state={{ newBusiness: true }}/>
    : <RdvUrbDeniedAccess/>;
}

/** Protege el alta y edición de inmuebles para roles de escritura. */
function RdvUrbPropertyWriteRoute({ category = "property" }) {
  const { user } = useRdvUrbAuth();

  if (!rdvUrbCanWrite(user.role, "propiedades")) {
    return <RdvUrbDeniedAccess/>;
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
 *               └── Datos y reportes
 *                     └── Módulos empresariales
 *
 * @returns {import("react").JSX.Element}
 */
export default function RdvUrbAppRouter() {
  return <BrowserRouter><Suspense fallback={<p role="status" className="p-5">Cargando módulo…</p>}><RdvUrbRoutes/></Suspense></BrowserRouter>;
}

function RdvUrbRoutes() {
  const navigate = useNavigate();
  const location = useLocation();
  const { expiry, user, isLoading } = useRdvUrbAuth();

  useEffect(() => {
    function denied(event) {
      navigate("/403", { replace: true, state: { attempts: event.detail } });
    }
    window.addEventListener("access-denied", denied);
    return () => window.removeEventListener("access-denied", denied);
  }, [navigate]);

  if (expiry) return <RdvUrbAccessPage status={401} reason={expiry}/>;
  if (isLoading) return <p role="status" className="p-8">Validando sesión...</p>;
  return (
      <Routes>
        <Route path="/" element={<Navigate to={user ? "/seleccionar-empresa" : "/login"} replace/>}/>
        <Route path="/400" element={<RdvUrbAccessPage status={400}/>}/>
        <Route path="/401" element={user ? <Navigate to="/seleccionar-empresa" replace/> : <RdvUrbAccessPage status={401}/>}/>
        <Route path="/404" element={<RdvUrbAccessPage status={404}/>}/>

        {/* Autenticación */}
        <Route
          path="/login"
          element={<RdvUrbLoginRoute />}
        />

        {/* Rutas que requieren sesión */}
        <Route element={<RdvUrbSessionRoute />}>

          <Route path="/403" element={<RdvUrbAccessPage status={403} attempts={location.state?.attempts}/>}/>
          <Route element={<RdvUrbGlobalRoute/>}>
            <Route path="/administracion" element={<RdvUrbAdministrationRoute/>}>
              <Route index element={<RdvUrbAdministrationPage/>}/>
              <Route path="catalogos" element={<RdvUrbCatalogPage/>}/>
              <Route path="alertas" element={<RdvUrbNotificationSettingsPage/>}/>
              <Route path="auditoria" element={<RdvUrbAudit/>}/>
              <Route path="sistema" element={<RdvUrbSystemSettingsPage/>}/>
            </Route>
            <Route path="/alertas" element={<RdvUrbNotificationsRoute/>}/>
          </Route>
          <Route path="/usuarios" element={<Navigate to="/administracion" replace />} />
          <Route path="/roles" element={<Navigate to="/administracion" replace />} />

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
              element={<Navigate to="/reportes" replace />}
            />
            <Route
              path="/reportes"
              element={<RdvUrbReportsPage />}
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
            <Route path="/finanzas/:id" element={<RdvUrbBusinessPage financeOnly/>} />
            <Route path="/negocios/nuevo" element={<RdvUrbNewBusinessRoute/>} />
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
                  item.key !== "reportes" &&
                  item.key !== "datos"
              )
              .map((item) => (
                <Route
                  key={item.key}
                  path={`/${item.key}`}
                  element={<RdvUrbModuleRoute item={item} />}
                />
              ))}

          </Route>
        </Route>
        <Route path="*" element={<RdvUrbAccessPage status={404}/>}/>
      </Routes>
  );
}
