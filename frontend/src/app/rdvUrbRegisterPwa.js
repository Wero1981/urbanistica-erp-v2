export async function rdvUrbRegisterPwa() {
  if (!window.isSecureContext || !("serviceWorker" in navigator)) return;
  const worker = navigator.serviceWorker;
  const version = encodeURIComponent(new URL(import.meta.url).pathname);
  const registration = await worker.register(`/urbanistica-sw.js?v=${version}`, { updateViaCache: "none" });
  function offerUpdate(next) {
    if (!next || !worker.controller) return;
    if (window.confirm("Hay una versión nueva de Urbanística. ¿Recargar ahora? Los cambios sin guardar se perderán.")) {
      worker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
      next.postMessage("activate");
    }
  }
  offerUpdate(registration.waiting);
  registration.addEventListener("updatefound", () => {
    const next = registration.installing;
    next?.addEventListener("statechange", () => {
      if (next.state === "installed") offerUpdate(next);
    });
  });
}
