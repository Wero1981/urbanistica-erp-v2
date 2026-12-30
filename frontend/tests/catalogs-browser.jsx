import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { RdvUrbCatalogPage } from "../src/modules/catalogs/index.js";
import { RdvUrbCompanyProvider } from "../src/modules/companies/index.js";
import { rdvUrbApiClient } from "../src/core/http/rdvUrbApiClient.js";

const result = document.getElementById("result");
const requests = [];
const find = selector => document.querySelector(selector);
const rows = [{ id: 1, name: "Bodega", code: "01", prefix: "BOD", is_active: true }];
async function until(check, message) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (check()) return;
    await new Promise(resolve => setTimeout(resolve, 15));
  }
  throw new Error(message);
}

// Se ejercita el cliente central sin conectar el navegador a una instalación.
rdvUrbApiClient.defaults.adapter = async config => {
  requests.push(config);
  const response = data => ({ config, headers: {}, status: 200, data });
  if (config.url === "/companies/7/") return response({ id: 7, name: "Firma de prueba" });
  if (config.url.includes("financial-categories")) return response([
    { id: 7, kind: "income", name: "Ingresos", is_active: true },
    { id: 8, kind: "expense", name: "Gastos", is_active: true },
  ]);
  if (config.method === "post") return response({ ...JSON.parse(config.data), id: 2, is_active: true });
  if (config.method === "patch") return response({ ...rows[0], ...JSON.parse(config.data) });
  return response({ results: rows, next: null });
};

try {
  sessionStorage.setItem("urbanistica-v2.company", "7");
  createRoot(find("#root")).render(<MemoryRouter><RdvUrbCompanyProvider>
    <RdvUrbCatalogPage/>
  </RdvUrbCompanyProvider></MemoryRouter>);
  await until(() => find('[title="Editar Bodega"]'), "Falta el listado inicial");
  find('[title="Editar Bodega"]').click();
  await until(() => find("#catalog-prefix")?.readOnly && find("#catalog-code")?.readOnly, "Claves sin proteger");
  find("dialog button").click();
  await until(() => !find("dialog"), "No cerró el editor");
  find('[title="Desactivar Bodega"]').click();
  await until(() => find("dialog"), "Falta confirmación");
  find("dialog button:last-child").click();
  await until(() => find('[title="Activar Bodega"]'), "No se actualizó el estado");
  [...document.querySelectorAll("button")].find(button => button.textContent === "Nuevo registro").click();
  await until(() => find("#catalog-name"), "No se abrió el formulario");
  find("#catalog-name").value = "Local";
  find("#catalog-code").value = "02";
  find("#catalog-prefix").value = "LOC";
  find("dialog form").requestSubmit();
  await until(() => find('[title="Editar Local"]'), "No se guardó el registro");
  if (requests.some(request => request.headers["X-Company-ID"])) throw new Error("Empresa en catálogo global");
  const selector = find("select");
  selector.value = "Categorías de gastos";
  selector.dispatchEvent(new Event("change", { bubbles: true }));
  await until(() => find('[title="Editar Gastos"]'), "No se cargaron las categorías");
  if (find('[title="Editar Ingresos"]') || requests.at(-1).headers["X-Company-ID"] !== "7"
    || !document.body.textContent.includes("Firma de prueba")) throw new Error("Alcance incorrecto");
  result.textContent = "PASS Catálogos, claves, cambio de estado, creación y contexto de empresa";
} catch (error) {
  result.textContent = "FAIL " + error.message;
}
