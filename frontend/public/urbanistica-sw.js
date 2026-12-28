// Sin interceptar solicitudes ni usar Cache Storage. Una nueva versión espera
// al cierre de las ventanas de la versión anterior salvo confirmación explícita.
globalThis.addEventListener("message", event => {
  if (event.data === "activate") event.waitUntil(globalThis.skipWaiting());
});
