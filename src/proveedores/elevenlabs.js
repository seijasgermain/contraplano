// ElevenLabs (voz, efectos y música) a través del intermediario de la nube: la clave nunca llega al navegador.
import { VOICE_ID } from "../dominio/proyecto.js";

const limpio = (valor) => String(valor ?? "").trim();

/** Mensaje claro para un error de ElevenLabs o del intermediario. */
export function elevenError(status, payload) {
  const detail = payload?.detail;
  const code = String(detail?.status || detail?.code || "");
  const message = limpio(typeof detail === "string" ? detail : Array.isArray(detail) ? detail.map((item) => item?.msg).filter(Boolean).join(" · ") : detail?.message);
  if (status === 412) return "Falta la clave de ElevenLabs en Cloudflare (ELEVENLABS_API_KEY, tipo Secret).";
  if (!detail && payload?.error?.message) return "Claves en la nube · " + limpio(payload.error.message);
  if (/quota|credit/i.test(code + " " + message)) return "No te quedan créditos suficientes en ElevenLabs para esto." + (message ? " " + message.slice(0, 160) : "");
  if (status === 401 || /invalid_api_key|unauthorized/i.test(code)) return "ElevenLabs rechazó la clave. Revisa ELEVENLABS_API_KEY en Cloudflare.";
  if (status === 429) return "ElevenLabs está ocupado o llegaste al límite de solicitudes a la vez. Espera un momento y vuelve a intentarlo.";
  return "ElevenLabs · " + (message || "error " + status).slice(0, 250);
}

/** Una voz de la lista de ElevenLabs, con solo lo que la app muestra. null si no es válida. */
export function vozDeLista(voice) {
  if (!VOICE_ID.test(voice?.voice_id || "")) return null;
  const labels = voice.labels && typeof voice.labels === "object" ? voice.labels : {};
  return {
    id: voice.voice_id, name: limpio(voice.name).slice(0, 80) || voice.voice_id,
    detail: [labels.gender, labels.age, labels.accent, labels.descriptive || labels.description].map(limpio).filter(Boolean).join(", ").slice(0, 90),
    preview: /^https:\/\/storage\.googleapis\.com\//.test(voice.preview_url || "") ? voice.preview_url : "",
    langs: (voice.verified_languages || []).map((item) => limpio(item?.language).toLowerCase()).filter(Boolean),
  };
}

/** @param {{ enNube: () => boolean, pedir?: typeof fetch }} piezas */
export function crearElevenLabs({ enNube, pedir = (...a) => fetch(...a) }) {
  async function llamar(path, { method = "GET", body, query, timeout = 180000 } = {}) {
    if (!enNube()) throw new Error("Registra ELEVENLABS_API_KEY como Secret en Cloudflare para generar con ElevenLabs.");
    const url = "/api/ai/elevenlabs" + path + (query ? "?" + new URLSearchParams(query) : "");
    let response;
    try {
      response = await pedir(url, {
        method, credentials: "same-origin",
        headers: { "X-Contraplano": "1", ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      throw new Error(error.name === "TimeoutError" ? "ElevenLabs tardó demasiado. Intenta nuevamente." : "No se pudo conectar con ElevenLabs. Revisa tu conexión.");
    }
    if (!response.ok) throw new Error(elevenError(response.status, await response.json().catch(() => null)));
    return response;
  }

  return {
    llamar,
    /** Todas las voces de la cuenta (por páginas, hasta 500). */
    async voces() {
      const voces = [];
      let token = "";
      do {
        const query = { page_size: "100", sort: "name", sort_direction: "asc" };
        if (token) query.next_page_token = token;
        const data = await (await llamar("/v2/voices", { query })).json();
        for (const voice of data.voices || []) {
          const voz = vozDeLista(voice);
          if (voz) voces.push(voz);
        }
        token = data.has_more ? String(data.next_page_token || "") : "";
      } while (token && voces.length < 500);
      return voces;
    },
  };
}
