// Fuentes de música: YouTube Data API (vistas y videos oficiales), Deezer (catálogo con BPM) y GetSongBPM.
// Cada una es un adaptador con una sola función de consulta; los errores salen como mensajes claros.
import { porLaNube } from "./ia.js";
import { plain as plano } from "../dominio/texto.js";
const LIMITE = 25000;

/** Explica por qué YouTube rechazó la consulta, con el motivo que da Google. */
export function youtubeError(code, error, localKey) {
  const reasons = [...(Array.isArray(error?.errors) ? error.errors : []), ...(Array.isArray(error?.details) ? error.details : [])]
    .map(item => String(item?.reason || "")).concat(String(error?.status || "")).filter(Boolean);
  const has = (...names) => reasons.some(reason => names.includes(reason));
  const where = localKey ? "pégala en Ajustes de IA, en «Clave de YouTube»" : "regístrala en Cloudflare como Secret con el nombre YOUTUBE_API_KEY";
  const google = reasons[0] ? " (Google: " + reasons[0] + ")" : code ? " (código " + code + ")" : "";
  if (has("quotaExceeded", "dailyLimitExceeded", "rateLimitExceeded", "RATE_LIMIT_EXCEEDED")) {
    return "Se acabó la cuota gratis de YouTube por hoy. Se renueva a medianoche, hora del Pacífico (3 a. m. en Lima)." + google;
  }
  if (code >= 500) return "YouTube no respondió bien. Vuelve a intentarlo en un rato." + google;
  if (has("accessNotConfigured", "SERVICE_DISABLED")) {
    return "YouTube Data API v3 no está habilitada en el proyecto de Google de esa clave. Habilítala en Google Cloud (APIs y servicios › Biblioteca) y vuelve a intentarlo." + google;
  }
  return "YouTube no aceptó la clave para verificar las vistas. Las claves de Gemini solo sirven para Gemini: crea una clave para YouTube Data API v3 y " + where + "." + google;
}

/** YouTube Data API: con clave propia (o la de Gemini) o a través del intermediario en la nube. */
export function crearYouTube({ clave, enNube, pedir = (...a) => fetch(...a) }) {
  return async function consultar(path, params) {
    const key = clave();
    const url = new URL("https://www.googleapis.com/youtube/v3/" + path);
    url.search = new URLSearchParams(params);
    const request = { url: url.href, headers: key ? { "x-goog-api-key": key } : {} };
    if (!key && enNube()) porLaNube(request, "youtube");
    const response = await pedir(request.url, { headers: request.headers, signal: AbortSignal.timeout(LIMITE) }).catch(() => {
      throw new Error("No se pudo conectar con YouTube para comprobar las vistas.");
    });
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(youtubeError(response.status, data?.error, Boolean(key)));
    }
    return response.json();
  };
}

/** Deezer (sin clave, por la nube porque no permite CORS). Reintenta dos veces si limita las consultas (código 4). */
export function crearDeezer({ pedir = (...a) => fetch(...a), esperar = (ms) => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  return async function consultar(path, params = {}, kind = "json") {
    const query = new URLSearchParams(params).toString();
    for (let attempt = 0; ; attempt++) {
      const request = porLaNube({ url: "https://api.deezer.com" + path + (query ? "?" + query : ""), headers: {} }, "deezer");
      const response = await pedir(request.url, { headers: request.headers, signal: AbortSignal.timeout(LIMITE) }).catch(() => null);
      if (!response?.ok) {
        const detail = response?.headers.get("Content-Type")?.includes("json") ? plano((await response.json().catch(() => null))?.error?.message) : "";
        throw new Error(detail || "No se pudo consultar Deezer" + (response ? " (" + response.status + ")" : "") + ". Intenta de nuevo en un momento.");
      }
      if (kind === "blob") return response.blob();
      const data = await response.json().catch(() => null);
      if (!data) throw new Error("Deezer devolvió una respuesta que no se pudo leer.");
      if (data.error?.code === 4 && attempt < 2) { await esperar(5500); continue; }
      if (data.error) throw new Error(data.error.code === 4 ? "Deezer está recibiendo demasiadas consultas. Espera un minuto e inténtalo de nuevo." : "Deezer · " + (plano(data.error.message) || "error"));
      return data;
    }
  };
}

/** Las canciones de una respuesta de GetSongBPM, venga como lista u objeto. */
export function tempoItems(payload) {
  const found = payload?.tempo ?? payload?.search ?? payload;
  return Array.isArray(found) ? found : found && typeof found === "object" ? Object.values(found) : [];
}

/**
 * GetSongBPM por la nube: una página de canciones con ese BPM.
 * Devuelve la lista, o null si falló y `tolerar` es verdadero (ya hay canciones de otras páginas).
 */
export function crearGetSongBpm({ pedir = (...a) => fetch(...a) } = {}) {
  return async function porTempo(bpm, { tolerar = false } = {}) {
    const request = porLaNube({ url: "https://api.getsongbpm.com/tempo/?" + new URLSearchParams({ bpm: String(bpm), limit: "250" }), headers: {} }, "getsongbpm");
    const response = await pedir(request.url, { headers: request.headers, signal: AbortSignal.timeout(LIMITE) }).catch(() => null);
    if (!response?.ok) {
      if (tolerar) return null;
      if (response?.status === 412) throw new Error("Falta la clave de GetSongBPM en Cloudflare (GETSONGBPM_API_KEY, tipo Secret).");
      if (response?.status === 401 || response?.status === 403) throw new Error("GetSongBPM rechazó la clave. Revisa GETSONGBPM_API_KEY en Cloudflare.");
      throw new Error("No se pudo consultar GetSongBPM" + (response ? " (" + response.status + ")" : "") + ". Intenta de nuevo en un momento.");
    }
    return tempoItems(await response.json().catch(() => null));
  };
}
