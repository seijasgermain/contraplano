// Rutas de los trabajos en la nube (prompts por lotes con un Workflow): crear, leer el avance y detener.
// Crear un trabajo es un gasto: pide la llave del dispositivo por el monto que declara la app (los prompts que faltan).
import { json } from "../comun/respuestas.js";
import { autorizarGasto } from "../casos/llaves.js";
import { sobreLimite } from "../casos/gastos.js";
import { crearTrabajo, detenerTrabajo, leerPedidoDeTrabajo, leerTrabajo } from "../casos/trabajos.js";
import { errorDeLlave } from "./rutas-llaves.js";
import { UPSTREAMS } from "../proveedores/servicios.js";

export const rutaDeTrabajos = (ruta) => ruta === "/api/trabajos/prompts" || /^\/api\/trabajos\/tp[0-9a-f]{24}(?:\/detener)?$/.test(ruta);

export async function handleTrabajos(request, env, url, { usuario, sesion, llaveExigida, simulado }) {
  if (!env.PROMPTS || !env.DB || !usuario) return json({ error: { message: "La nube no tiene los trabajos activados.", code: "sin-trabajos" } }, 501);
  if (url.pathname === "/api/trabajos/prompts") {
    if (request.method !== "POST") return json({ error: { message: "Método no permitido." } }, 405);
    const pedido = leerPedidoDeTrabajo(await request.json().catch(() => null), (proveedor, ruta) => UPSTREAMS[proveedor]?.path.test(ruta) === true);
    if (pedido.error) return json({ error: { message: pedido.error } }, 400);
    if (llaveExigida) {
      const costo = Math.max(0, Number(request.headers.get("X-Contraplano-Costo")) || 0);
      const motivo = await autorizarGasto(request, env, sesion, costo);
      if (motivo) return errorDeLlave(motivo);
    }
    if (!simulado) {
      const limite = await sobreLimite(env, usuario);
      if (limite) return json({ error: { message: limite, code: "limite" } }, 402);
      if (!UPSTREAMS[pedido.proveedor].secret(env)) return json({ error: { message: "No hay una clave guardada en la nube para " + pedido.proveedor + "." } }, 412);
    }
    const { id, existente } = await crearTrabajo(env, usuario.id, pedido);
    if (!existente) await env.PROMPTS.create({ id, params: { trabajo: id } });
    return json({ id, existente, total: pedido.lotes.length });
  }
  const id = url.pathname.split("/")[3];
  if (url.pathname.endsWith("/detener")) {
    if (request.method !== "POST") return json({ error: { message: "Método no permitido." } }, 405);
    const detenido = await detenerTrabajo(env, usuario.id, id);
    if (detenido) await env.PROMPTS.get(id).then((instancia) => instancia.terminate()).catch(() => {});
    return json({ detenido });
  }
  if (request.method !== "GET") return json({ error: { message: "Método no permitido." } }, 405);
  const vistos = new Set((url.searchParams.get("vistos") || "").split(",").filter((v) => /^\d{1,2}$/.test(v)).map(Number));
  const trabajo = await leerTrabajo(env, usuario.id, id, vistos);
  return trabajo ? json(trabajo) : json({ error: { message: "Ese trabajo no existe." } }, 404);
}
