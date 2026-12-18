// Tomas de MAGI-2 por lote con Sand AI (Batch API, US$ 0,05/s). Reglas puras: armar la línea del lote,
// leer el estado y el resultado. Documentación revisada el 17-dic-2026 (platform.sand.ai/docs/batches y
// /docs/create-generation): el lote usa el cuerpo de POST /v2/generations, que solo acepta imágenes como
// reference_image (guían, no son el primer cuadro exacto), hasta 10, y generateAudio (true si no se dice).
import { SAND_BATCH } from "../../compartido/modelos-wavespeed.js";

const ASPECTOS = /^[1-9]\d{0,4}:[1-9]\d{0,4}$/;

/** custom_id de la toma: único en el archivo, ≤64 caracteres y sin caracteres de control. */
export const idDeLinea = (takeId, run) => String(takeId).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 20) + "-" + Math.max(1, Math.floor(run) || 1);

/** Segundos que se cobran: enteros, entre 4 y 30. */
export const segundosDeLote = (total) => Math.min(SAND_BATCH.max, Math.max(SAND_BATCH.min, Math.ceil(Number(total) - 1e-3)));
export const costoDeToma = (total) => Math.round(segundosDeLote(total) * SAND_BATCH.price * 10000) / 10000;

/**
 * Una línea del JSONL. imagenes: data URLs (o https) en el orden de los planos; la primera es la imagen clave.
 * El prompt dice qué imagen es cuál, porque el lote no fija el primer cuadro.
 */
export function lineaDeLote({ customId, prompt, imagenes = [], total, formato, audio = false }) {
  const lista = imagenes.filter(Boolean).slice(0, SAND_BATCH.refs);
  if (!String(prompt || "").trim()) throw new Error("Falta el prompt de la toma.");
  if (!lista.length) throw new Error("Falta la imagen de la toma.");
  const aspectRatio = ASPECTOS.test(String(formato || "")) ? String(formato) : "adaptive";
  const guia = lista.length === 1
    ? "Reference image 1 is the opening frame: start the video matching it as closely as possible (same people, faces, wardrobe, place and light)."
    : "Reference image N is the frame for shot N, in order: match each shot to its image as closely as possible (same people, faces, wardrobe, place and light).";
  return {
    custom_id: customId,
    body: {
      model: SAND_BATCH.model,
      parts: [{ type: "text", text: String(prompt).trim() + "\n\n" + guia }, ...lista.map((url) => ({ type: "reference_image", image: { url } }))],
      duration: segundosDeLote(total), aspectRatio, resolution: SAND_BATCH.resolution, generateAudio: Boolean(audio),
    },
  };
}

export const jsonl = (lineas) => lineas.map((linea) => JSON.stringify(linea)).join("\n") + "\n";

/** Plazo válido para completionWindow: "24h", "72h" o "168h". */
export const plazoDeLote = (horas) => (SAND_BATCH.windows.includes(Number(horas)) ? Number(horas) : SAND_BATCH.window) + "h";

/** Estado del lote (GET /v2/batches/{id}) en palabras, y si ya se puede leer el resultado. */
export function leerEstado(datos) {
  const p = datos?.progress || {};
  const terminado = datos?.status === "finished";
  if (datos?.pause === "insufficient_credits") return { terminado: false, pausa: true, texto: "En pausa: no te queda saldo en Sand AI. Recarga en platform.sand.ai antes de que venza el plazo y sigue sola." };
  if (terminado && datos.finishReason === "expired" && !p.succeeded) return { terminado, vencido: true, texto: "El plazo del lote venció sin hacer la toma. No se cobra: envíala de nuevo." };
  if (terminado) return { terminado, texto: "Lote terminado." };
  if (p.running > 0) return { terminado: false, texto: "Sand AI la está generando." };
  return { terminado: false, texto: "Esperando turno en el lote de Sand AI." };
}

/** Líneas del resultado (JSONL, en orden de llegada): la de esa toma o null. */
export function lineaDelResultado(texto, customId) {
  for (const fila of String(texto || "").split("\n")) {
    if (!fila.trim()) continue;
    let dato;
    try { dato = JSON.parse(fila); } catch { continue; }
    if (dato?.custom_id === customId) return dato;
  }
  return null;
}

const FALLAS = {
  batch_expired: "venció el plazo del lote antes de hacerla (no se cobra)",
  generation_failed: "Sand AI no pudo generarla (se devuelve el dinero)",
  generation_timeout: "Sand AI tardó demasiado (se devuelve el dinero)",
  content_policy_violation: "Sand AI la bloqueó por sus normas de contenido; ajusta el prompt o las imágenes",
  invalid_reference_media: "Sand AI no aceptó una de las imágenes",
  generation_canceled: "se canceló",
  result_unavailable: "el resultado ya no está disponible",
};

/** Qué pasó con la toma en el resultado: { ok, tarea } o { ok: false, texto }. */
export function leerLinea(linea) {
  if (!linea) return { ok: false, texto: "El lote terminó sin esta toma. Envíala de nuevo." };
  if (linea.status === "succeeded" && linea.task_id) return { ok: true, tarea: String(linea.task_id) };
  const codigo = String(linea.error?.code || "");
  return { ok: false, texto: "La toma no salió: " + (FALLAS[codigo] || String(linea.error?.message || "error de Sand AI").slice(0, 200)) + "." };
}

/** Mensaje claro para un error HTTP de Sand AI o del intermediario. */
export function errorDeSand(status, cuerpo) {
  const mensaje = String(cuerpo?.error?.message || cuerpo?.message || "").trim();
  const codigo = String(cuerpo?.error?.code || cuerpo?.code || "");
  if (status === 412) return "Falta la clave de Sand AI. Regístrala en Administración › Claves de servicios.";
  // Errores de la propia app (sesión, límite del mes, llave del dispositivo): su mensaje ya es claro.
  if (/^(?:sin-sesion|limite|llave-|firma)/.test(codigo) && mensaje) return mensaje;
  if (status === 401 || status === 403) return "Sand AI rechazó la clave. Revísala en Administración › Claves de servicios.";
  if (status === 402 || /insufficient|balance|credit/i.test(codigo + mensaje)) return "No te queda saldo en Sand AI. Recarga en platform.sand.ai.";
  if (status === 429) return "Sand AI recibe demasiados pedidos (20 por minuto). Espera un minuto y vuelve a intentarlo.";
  return "Sand AI · " + (mensaje || "error " + status).slice(0, 250);
}
