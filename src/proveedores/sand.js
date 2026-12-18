// Sand AI (MAGI-2 directo) por lote, a través del intermediario de la nube: la clave nunca llega al navegador.
// Envía una toma como lote de una línea, consulta su estado, lee el resultado y descarga el video.
import { errorDeSand, jsonl, plazoDeLote } from "../dominio/sand-lote.js";

export const SAND_ID = /^[A-Za-z0-9_-]{1,100}$/;

/** @param {{ enNube: () => boolean, pedir?: typeof fetch }} piezas */
export function crearSand({ enNube, pedir = (...a) => fetch(...a) }) {
  async function llamar(ruta, { method = "GET", form, timeout = 60000, costo = 0 } = {}) {
    if (!enNube()) throw new Error("Falta la clave de Sand AI. Regístrala en Administración › Claves de servicios.");
    let response;
    try {
      response = await pedir("/api/ai/sand" + ruta, {
        method, credentials: "same-origin", body: form,
        headers: { "X-Contraplano": "1", ...(costo > 0 ? { "X-Contraplano-Costo": String(Math.round(costo * 10000) / 10000) } : {}) },
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      throw new Error(error.name === "TimeoutError" ? "Sand AI tardó demasiado en responder. Intenta otra vez." : "No se pudo conectar con Sand AI. Revisa tu conexión.");
    }
    if (!response.ok) throw new Error(errorDeSand(response.status, await response.json().catch(() => null)));
    return response;
  }
  const json = async (ruta, opciones) => (await llamar(ruta, opciones)).json();

  return {
    /** Envía las líneas como un lote. Devuelve { id, expiresAt }. */
    async enviar(lineas, { horas, costo = 0, nombre = "tomas.jsonl" } = {}) {
      const form = new FormData();
      form.append("file", new Blob([jsonl(lineas)], { type: "application/jsonl" }), nombre);
      form.append("completionWindow", plazoDeLote(horas));
      const datos = await json("/v2/batches", { method: "POST", form, costo, timeout: 120000 });
      if (!SAND_ID.test(String(datos?.id || ""))) throw new Error("Sand AI no devolvió un número de lote.");
      return { id: String(datos.id), expiresAt: datos.expiresAt || null };
    },
    estado: (id) => json("/v2/batches/" + id, { timeout: 30000 }),
    resultado: async (id) => (await llamar("/v2/batches/" + id + "/result", { timeout: 60000 })).text(),
    descargar: async (tarea, timeout = 600000) => (await llamar("/media/" + tarea, { timeout })).blob(),
    async saldo() {
      const valor = Number((await json("/v1/balance", { timeout: 20000 }))?.availableBalance);
      return Number.isFinite(valor) ? valor : null;
    },
  };
}
