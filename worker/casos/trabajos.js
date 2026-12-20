// Trabajos en la nube: escribir los prompts por lotes aunque el teléfono se apague (pedido de Belkis, 20-dic-2026).
// La app manda los pedidos ya armados (uno por lote, iguales a los que mandaría por el intermediario); se guardan en D1
// y un Workflow de Cloudflare (flujos/prompts.js) los manda uno tras otro. Cada respuesta se guarda al llegar y la app
// la trae cuando se abre. El gasto se anota igual que en el intermediario. Sin "cloudflare:workers": se prueba en Node.
import { aiCost } from "../../compartido/precios.js";
import { asegurarEsquema } from "../datos/esquema.js";
import { datosDeIA, leerPedidoIA, respuestaDeIA } from "../dominio/simulado.js";
import { registrarGasto, sobreLimite } from "./gastos.js";

const ahora = () => Math.floor(Date.now() / 1000);
export const MAX_LOTES = 12;
export const TEXTOS = ["gemini", "claude", "openai"];

/** Error que no vale la pena reintentar (clave rechazada, política de contenido, límite del mes). */
export const definitivo = (mensaje) => Object.assign(new Error(mensaje), { definitivo: true });

/** Valida lo que manda la app. Devuelve { lotes } o { error }. */
export function leerPedidoDeTrabajo(datos, rutaValida) {
  const proveedor = String(datos?.proveedor || "");
  if (!TEXTOS.includes(proveedor)) return { error: "Proveedor no válido." };
  const proyecto = String(datos?.proyecto || "");
  if (!/^[0-9a-f]{16}$/.test(proyecto)) return { error: "Proyecto no válido." };
  const lotes = Array.isArray(datos?.lotes) ? datos.lotes : [];
  if (!lotes.length || lotes.length > MAX_LOTES) return { error: "Lotes no válidos." };
  const salida = [];
  for (const lote of lotes) {
    const ruta = String(lote?.ruta || "");
    const indices = Array.isArray(lote?.indices) ? lote.indices : [];
    if (!rutaValida(proveedor, ruta) || !lote.cuerpo || typeof lote.cuerpo !== "object" || Array.isArray(lote.cuerpo)) return { error: "Lote no válido." };
    if (!indices.length || indices.length > 60 || !indices.every((i) => Number.isInteger(i) && i > 0 && i < 1000)) return { error: "Cortes no válidos." };
    const cuerpo = JSON.stringify(lote.cuerpo);
    if (cuerpo.length > 900000) return { error: "Lote demasiado grande." };
    salida.push({ ruta, cuerpo, indices });
  }
  const modelo = proveedor === "gemini" ? (salida[0].ruta.match(/\/models\/([^:/]+):/) || [])[1] || "" : String(lotes[0].cuerpo.model || "");
  return { proveedor, proyecto, modelo: modelo.slice(0, 80), lotes: salida };
}

/** Crea el trabajo y sus lotes. Si el proyecto ya tiene uno en curso, devuelve ese. */
export async function crearTrabajo(env, usuarioId, pedido) {
  await asegurarEsquema(env.DB);
  const enCurso = await env.DB.prepare("SELECT id FROM trabajos WHERE usuario_id = ? AND proyecto = ? AND estado = 'en-curso'").bind(usuarioId, pedido.proyecto).first();
  if (enCurso) return { id: enCurso.id, existente: true };
  // Limpieza: lo de hace más de 30 días ya no se va a buscar.
  await env.DB.prepare("DELETE FROM trabajo_lotes WHERE trabajo_id IN (SELECT id FROM trabajos WHERE creado < ?)").bind(ahora() - 30 * 86400).run();
  await env.DB.prepare("DELETE FROM trabajos WHERE creado < ?").bind(ahora() - 30 * 86400).run();
  const id = "tp" + [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO trabajos (id, usuario_id, proyecto, proveedor, modelo, estado, total, hechos, error, creado, actualizado) VALUES (?, ?, ?, ?, ?, 'en-curso', ?, 0, '', ?, ?)")
      .bind(id, usuarioId, pedido.proyecto, pedido.proveedor, pedido.modelo, pedido.lotes.length, ahora(), ahora()),
    ...pedido.lotes.map((lote, n) => env.DB.prepare("INSERT INTO trabajo_lotes (trabajo_id, n, ruta, cuerpo, indices, estado, respuesta, intentos) VALUES (?, ?, ?, ?, ?, 'pendiente', '', 0)")
      .bind(id, n, lote.ruta, lote.cuerpo, JSON.stringify(lote.indices))),
  ]);
  return { id, existente: false };
}

export async function leerTrabajo(env, usuarioId, id, vistos = new Set()) {
  await asegurarEsquema(env.DB);
  const trabajo = await env.DB.prepare("SELECT * FROM trabajos WHERE id = ? AND usuario_id = ?").bind(id, usuarioId).first();
  if (!trabajo) return null;
  const { results } = await env.DB.prepare("SELECT n, indices, estado, respuesta FROM trabajo_lotes WHERE trabajo_id = ? ORDER BY n").bind(id).all();
  return {
    id, estado: trabajo.estado, total: trabajo.total, hechos: trabajo.hechos, error: trabajo.error, proveedor: trabajo.proveedor, modelo: trabajo.modelo,
    lotes: results.map((fila) => ({ n: fila.n, indices: JSON.parse(fila.indices), estado: fila.estado,
      ...(fila.estado === "listo" && !vistos.has(fila.n) ? { respuesta: JSON.parse(fila.respuesta) } : {}) })),
  };
}

export async function marcarTrabajo(env, id, estado, error = "") {
  await asegurarEsquema(env.DB);
  // Un trabajo detenido por la persona no vuelve a «en curso» ni a «listo».
  await env.DB.prepare("UPDATE trabajos SET estado = ?, error = ?, actualizado = ? WHERE id = ? AND estado = 'en-curso'").bind(estado, String(error).slice(0, 400), ahora(), id).run();
}

export async function detenerTrabajo(env, usuarioId, id) {
  await asegurarEsquema(env.DB);
  const cambio = await env.DB.prepare("UPDATE trabajos SET estado = 'detenido', actualizado = ? WHERE id = ? AND usuario_id = ? AND estado = 'en-curso'").bind(ahora(), id, usuarioId).run();
  return cambio.meta.changes === 1;
}

/** Los lotes que faltan (para el Workflow). */
export async function lotesPendientes(env, id) {
  await asegurarEsquema(env.DB);
  const { results } = await env.DB.prepare("SELECT n FROM trabajo_lotes WHERE trabajo_id = ? AND estado != 'listo' ORDER BY n").bind(id).all();
  return results.map((fila) => fila.n);
}

const MOTIVO_HTTP = (nombre, status, detalle) => (status === 401 || status === 403 ? nombre + " rechazó la clave guardada en la nube." :
  status === 429 ? nombre + " alcanzó el límite de uso." : nombre + " devolvió un error (" + status + ")" + (detalle ? ": " + detalle.slice(0, 200) : "."));

/**
 * Escribe un lote: llama a la IA con la clave de la nube, anota el gasto, comprueba que vinieron todos los cortes
 * y guarda la respuesta. Lanza un error para que el Workflow reintente; con `definitivo` no se reintenta.
 * `ia` trae los proveedores (se pasan desde el Workflow): upstream(proveedor), streamRequest, collectStream y decodificar.
 * @param {{ env: object, simulado: boolean, ia: object, pedir?: typeof fetch }} piezas
 */
export async function escribirLote({ env, simulado, ia, pedir = (...a) => fetch(...a) }, id, n) {
  await asegurarEsquema(env.DB);
  const trabajo = await env.DB.prepare("SELECT t.*, u.limite_usd FROM trabajos t LEFT JOIN usuarios u ON u.id = t.usuario_id WHERE t.id = ?").bind(id).first();
  if (!trabajo || trabajo.estado !== "en-curso") return "detenido";
  const lote = await env.DB.prepare("SELECT * FROM trabajo_lotes WHERE trabajo_id = ? AND n = ?").bind(id, n).first();
  if (!lote) throw definitivo("Falta el lote " + (n + 1) + ".");
  if (lote.estado === "listo") return "listo";
  const proveedor = trabajo.proveedor;
  const upstream = ia.upstream(proveedor);
  const nombre = { gemini: "Gemini", claude: "Claude", openai: "OpenAI" }[proveedor];
  const cuerpo = JSON.parse(lote.cuerpo);
  await env.DB.prepare("UPDATE trabajo_lotes SET intentos = intentos + 1 WHERE trabajo_id = ? AND n = ?").bind(id, n).run();
  let payload;
  if (simulado) {
    const { esquema, texto } = leerPedidoIA(proveedor, cuerpo);
    payload = respuestaDeIA(proveedor, datosDeIA(esquema, texto));
  } else {
    const limite = await sobreLimite(env, { id: trabajo.usuario_id, limite_usd: trabajo.limite_usd });
    if (limite) throw definitivo(limite);
    const clave = upstream.secret(env);
    if (!clave) throw definitivo("No hay una clave de " + nombre + " guardada en la nube.");
    const destino = new URL(upstream.origin + lote.ruta);
    ia.streamRequest(proveedor, destino, cuerpo);
    const headers = new Headers({ "Content-Type": "application/json" });
    if (proveedor === "claude") headers.set("anthropic-version", "2023-06-01");
    upstream.auth(headers, clave);
    const respuesta = await pedir(destino, { method: "POST", headers, body: JSON.stringify(cuerpo) });
    if (!respuesta.ok) {
      const detalle = String((await respuesta.json().catch(() => null))?.error?.message || "");
      const error = MOTIVO_HTTP(nombre, respuesta.status, detalle);
      // 4xx (salvo 408/409/429) no mejora con otro intento.
      if (respuesta.status >= 400 && respuesta.status < 500 && ![408, 409, 429].includes(respuesta.status)) throw definitivo(error);
      throw new Error(error);
    }
    payload = /event-stream/.test(respuesta.headers.get("Content-Type") || "") ? await ia.collectStream(proveedor, respuesta) : await respuesta.json();
    if (payload?.contraplanoStatus) throw new Error(nombre + " · " + (payload.error?.message || "error " + payload.contraplanoStatus));
    const { cost } = aiCost(proveedor, trabajo.modelo, payload, new Date().toISOString());
    await registrarGasto(env, trabajo.usuario_id, { proveedor, modelo: trabajo.modelo, costo: cost ?? 0, detalle: "Prompts en la nube · lote " + (n + 1) + (cost === null ? " · modelo sin precio en la tabla" : "") }).catch(() => {});
  }
  const { text, truncated, refused } = ia.decodificar(proveedor, payload);
  if (refused) throw definitivo(nombre + " rechazó la solicitud por sus políticas de contenido. Revisa el relato o prueba con otro modelo.");
  if (truncated) throw definitivo(nombre + " cortó la respuesta del lote " + (n + 1) + ". Prueba con otro modelo en Ajustes de IA.");
  let datos = null;
  try { datos = JSON.parse(text); } catch { /* Se reintenta abajo. */ }
  const escritos = new Set((Array.isArray(datos?.cuts) ? datos.cuts : []).filter((c) => Number.isInteger(c?.index) && String(c.image || "").trim() && String(c.video || "").trim()).map((c) => c.index));
  const faltan = JSON.parse(lote.indices).filter((i) => !escritos.has(i));
  if (faltan.length) throw new Error(nombre + " no devolvió los prompts de " + (faltan.length === 1 ? "un corte" : faltan.length + " cortes") + " del lote " + (n + 1) + ".");
  // Se guarda la respuesta sin el razonamiento (no hace falta y pesa).
  const guardar = proveedor === "claude" ? { ...payload, content: (payload.content || []).filter((p) => p.type === "text") } : payload;
  await env.DB.batch([
    env.DB.prepare("UPDATE trabajo_lotes SET estado = 'listo', respuesta = ? WHERE trabajo_id = ? AND n = ?").bind(JSON.stringify(guardar), id, n),
    env.DB.prepare("UPDATE trabajos SET hechos = (SELECT COUNT(*) FROM trabajo_lotes WHERE trabajo_id = ? AND estado = 'listo'), actualizado = ? WHERE id = ?").bind(id, ahora(), id),
  ]);
  return "listo";
}

/** Recorre los lotes que faltan, cada uno como un paso del Workflow (`paso(nombre, fn)` reintenta y guarda). */
export async function correrTrabajo(id, { pendientes, paso, lote, marcar }) {
  const lista = await paso("pendientes", () => pendientes(id));
  for (const n of lista) {
    let resultado;
    try {
      resultado = await paso("lote-" + n, () => lote(id, n));
    } catch (error) {
      await paso("fallo", () => marcar(id, "fallo", error?.message || "No se pudo escribir un lote."));
      return "fallo";
    }
    if (resultado === "detenido") return "detenido";
  }
  await paso("listo", () => marcar(id, "listo"));
  return "listo";
}
