// Servidor mínimo para las pruebas de recorrido: sirve la app armada (dist/), igual que Cloudflare.
// Con RAIZ=. sirve la carpeta del repositorio (versión antigua de un solo archivo, para comparar).
// Las rutas /api/* no existen aquí: cada prueba las simula con respuestas falsas.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const root = normalize(join(repo, process.env.RAIZ || "dist") + "/");
const port = Number(process.env.PORT || 4173);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json", ".svg": "image/svg+xml" };

createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://x").pathname);
  const file = normalize(join(root, path === "/" ? "index.html" : path));
  if (!file.startsWith(root) || path.startsWith("/api/") || /\/(\.git|node_modules|tests)\//.test(path + "/")) {
    response.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(file);
    response.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream" }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, "127.0.0.1", () => console.log("Contraplano de prueba en http://127.0.0.1:" + port));
