import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("PWA instalable sin interceptar tráfico ni almacenar respuestas", () => {
  const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
  assert.equal(manifest.display, "standalone");
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(item => item.sizes === `${size}x${size}`);
    const png = readFileSync("public" + icon.src);
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
  const listeners = {};
  let activated = false;
  runInNewContext(readFileSync("public/urbanistica-sw.js", "utf8"), {
    addEventListener: (key, handler) => { listeners[key] = handler; },
    skipWaiting: () => { activated = true; },
  });
  assert.deepEqual(Object.keys(listeners), ["message"]);
  assert.equal(activated, false);
  listeners.message({ data: "activate", waitUntil() {} });
  assert.equal(activated, true);
});
