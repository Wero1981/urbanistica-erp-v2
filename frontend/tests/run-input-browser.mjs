import { spawn } from "node:child_process";
import { createServer } from "vite";

// Utiliza el navegador instalado; no descarga herramientas ni dependencias.
const catalogs = process.argv.includes("--catalogs");
const server = await createServer({ server: { host: "127.0.0.1", port: 0, strictPort: true } });
try {
  await server.listen();
  const port = server.httpServer.address().port;
  const browser = spawn(process.env.CHROMIUM_BIN ?? "chromium", [
    "--headless", "--no-sandbox", "--disable-gpu", "--virtual-time-budget=15000", "--dump-dom",
    `http://127.0.0.1:${port}/tests/${catalogs ? "catalogs" : "input"}-browser.html`,
  ]);
  let output = "";
  let errors = "";
  browser.stdout.on("data", chunk => { output += chunk; });
  browser.stderr.on("data", chunk => { errors += chunk; });
  const timer = setTimeout(() => browser.kill(), catalogs ? 180000 : 60000);
  const code = await new Promise((resolve, reject) => {
    browser.once("error", reject);
    browser.once("close", resolve);
  }).finally(() => clearTimeout(timer));
  const result = output.match(/<pre id="result">([\s\S]*?)<\/pre>/)?.[1];
  console.log(result ?? errors);
  if (code !== 0 || !result?.startsWith("PASS ")) process.exitCode = 1;
} finally {
  await server.close();
}
