// WaveSpeed (imágenes, videos y lipsync) a través del intermediario de la nube: la clave nunca llega al navegador.
// Envía trabajos, espera el resultado consultando cada pocos segundos y traduce los errores a mensajes claros.
import { pad2 } from "../dominio/texto.js";

export const WAVE_ID = /^[A-Za-z0-9_-]{6,100}$/;

/** Mensaje claro para un error de WaveSpeed o del intermediario. */
export function waveError(status, payload) {
  const message = String(payload?.message || payload?.data?.error || payload?.error?.message || "").trim();
  if (status === 412) return "Falta la clave de WaveSpeed en Cloudflare (WAVESPEED_API_KEY, tipo Secret).";
  if (payload?.error?.message) return message;
  if (/balance|insufficient|credit|recharge|余额/i.test(message) || status === 402) return "No te queda saldo suficiente en WaveSpeed. Recarga en wavespeed.ai y vuelve a intentarlo.";
  if (status === 401 || status === 403) return "WaveSpeed rechazó la clave. Revisa WAVESPEED_API_KEY en Cloudflare.";
  if (status === 429) return "WaveSpeed está recibiendo demasiadas solicitudes a la vez. Espera un momento y vuelve a intentarlo.";
  if (/sensitive|nsfw|safety|moderat|policy|prohibited/i.test(message)) return "WaveSpeed bloqueó el pedido por sus normas de contenido. Ajusta el prompt y vuelve a intentarlo.";
  return "WaveSpeed · " + (message || "error " + status).slice(0, 250);
}

// Estado que informa WaveSpeed y tiempo transcurrido, para saber si el pedido espera turno o ya se está generando.
export const WAVE_PHASES = { created: "en cola en WaveSpeed, esperando turno", processing: "generándose en WaveSpeed", completed: "terminado, descargando" };
export const waveProgress = (name, elapsed, phase) => name + " · " + (WAVE_PHASES[phase] || "esperando respuesta de WaveSpeed") + " · " +
  Math.floor(elapsed / 60) + ":" + pad2(elapsed % 60);

const esperarMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @param {{ enNube: () => boolean, pedir?: typeof fetch, esperar?: (ms: number) => Promise<void>, reloj?: () => number }} piezas
 */
export function crearWaveSpeed({ enNube, pedir = (...a) => fetch(...a), esperar = esperarMs, reloj = () => Date.now() }) {
  let activos = 0;

  async function llamar(path, { method = "GET", body, form, timeout = 60000, costo = 0 } = {}) {
    if (!enNube()) throw new Error("Registra WAVESPEED_API_KEY como Secret en Cloudflare para generar con WaveSpeed.");
    let response;
    try {
      response = await pedir("/api/ai/wavespeed" + path, {
        method, credentials: "same-origin",
        // El costo estimado ayuda a la nube a pedir la huella en un gasto grande (ella no sabe cuánto dura el audio).
        headers: { "X-Contraplano": "1", ...(body ? { "Content-Type": "application/json" } : {}), ...(costo > 0 ? { "X-Contraplano-Costo": String(Math.round(costo * 10000) / 10000) } : {}) },
        body: form || (body ? JSON.stringify(body) : undefined),
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      throw new Error(error.name === "TimeoutError" ? "WaveSpeed tardó demasiado en responder. Intenta nuevamente." : "No se pudo conectar con WaveSpeed. Revisa tu conexión.");
    }
    if (!response.ok) throw new Error(waveError(response.status, await response.json().catch(() => null)));
    return response;
  }

  async function json(path, options) {
    const data = await (await llamar(path, options)).json().catch(() => null);
    if (!data || (data.code && data.code !== 200)) throw new Error(waveError(data?.code || 0, data || {}));
    return data.data || {};
  }

  // Espera a que WaveSpeed termine un trabajo ya pedido. Un error con final = true quiere decir que no va a terminar.
  async function esperarTrabajo(id, { onTick, limit }) {
    const started = reloj();
    let phase = "created";
    onTick?.(0, phase);
    for (;;) {
      await esperar(reloj() - started < 20000 ? 1500 : 3000);
      if (reloj() - started > limit) throw new Error("WaveSpeed sigue trabajando después de " + Math.round(limit / 60000) + " minutos.");
      let data;
      try {
        data = await json("/api/v3/predictions/" + id + "/result", { timeout: 30000 });
      } catch (error) {
        if (/conectar|tardó/.test(error.message)) continue;
        if (/not found|no encontr|404/i.test(error.message)) error.final = true;
        throw error;
      }
      if (typeof data.status === "string" && data.status) phase = data.status;
      onTick?.(Math.round((reloj() - started) / 1000), phase);
      if (data.status === "completed") {
        const outputs = (Array.isArray(data.outputs) ? data.outputs : []).filter((url) => typeof url === "string" && /^https:\/\//.test(url));
        if (!outputs.length) throw Object.assign(new Error("WaveSpeed terminó sin entregar el archivo."), { final: true });
        return { id, remote: outputs[0] };
      }
      if (["failed", "cancelled", "timeout", "deleted"].includes(data.status)) throw Object.assign(new Error(waveError(0, { message: data.error || "el trabajo terminó como " + data.status })), { final: true });
    }
  }

  return {
    llamar, json,
    esperar: esperarTrabajo,
    /** Trabajos en curso en esta página (para avisar antes de recargar). */
    activos: () => activos,
    /** Envía el trabajo y espera el resultado. onId recibe el id apenas existe (para retomarlo tras recargar). */
    async ejecutar(path, body, { onTick, limit, onId, costo = 0 }) {
      activos++;
      try {
        const id = (await json(path, { method: "POST", body, costo }))?.id;
        if (!WAVE_ID.test(id || "")) throw new Error("WaveSpeed no devolvió un identificador de trabajo.");
        await onId?.(id);
        return await esperarTrabajo(id, { onTick, limit });
      } finally {
        activos--;
      }
    },
    descargar: async (id, timeout) => (await llamar("/media/" + id + "/0", { timeout })).blob(),
    async saldo() {
      const value = Number((await json("/api/v3/balance", { timeout: 20000 })).balance);
      return Number.isFinite(value) ? value : null;
    },
  };
}
