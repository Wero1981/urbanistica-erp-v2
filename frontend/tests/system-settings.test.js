import { test } from "node:test";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { rdvUrbAccessWarnings } from "../src/modules/system-settings/utils/rdvUrbSystemValues.js";
import { rdvUrbAccessQr } from "../src/modules/system-settings/utils/rdvUrbAccessQr.js";

test("las advertencias distinguen las dos direcciones", () => {
  const network = {
    primary_url: "https://erp.local/", alternative_url: "https://192.168.1.5/",
    protocol: "https", assignment: "dhcp", dns_ok: false, alternative_certificate_ok: false,
    primary_available: false, alternative_available: true,
  };
  assert.match(rdvUrbAccessWarnings(network, false).join(" "), /no disponible.*DNS/);
  assert.match(rdvUrbAccessWarnings(network, true).join(" "), /dinámica.*certificado/);
  assert.match(rdvUrbAccessWarnings({}, true)[0], /sin configurar/);
  assert.match(rdvUrbAccessWarnings({ primary_url: network.primary_url }, false)[0], /sin comprobar/);
});

test("el QR coincide con la matriz de referencia en modo byte 11-L y máscara 0", () => {
  const matrix = rdvUrbAccessQr("https://erp.local/");
  const hash = createHash("sha256").update(JSON.stringify(matrix)).digest("hex");
  assert.equal(hash, "53be7853581886e377fd7521e80b4dd7f19ff3def87c6ca60b23f37f32f4efff");
});
