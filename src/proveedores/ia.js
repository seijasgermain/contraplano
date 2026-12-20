// Puerta única a las IA de texto (Gemini, Claude, OpenAI): arma el pedido, lo manda directo o por la nube,
// traduce los errores a mensajes claros y devuelve el JSON pedido. Patrón fachada + adaptadores (ia-formatos.js).
// No conoce el estado de la app: recibe los ajustes, qué claves hay en la nube y a quién avisar el gasto.
import { aiRequest, decodeAiResponse } from "./ia-formatos.js";
import { PROVIDERS } from "../dominio/modelos.js";

const CABECERAS_DE_CLAVE = ["x-goog-api-key", "x-api-key", "Authorization", "anthropic-dangerous-direct-browser-access"];

/** Lleva un pedido directo al proveedor hacia el intermediario de la nube (/api/ai/<proveedor>/…), sin la clave. */
export function porLaNube(request, provider) {
  const upstream = new URL(request.url);
  request.url = "/api/ai/" + provider + upstream.pathname + upstream.search;
  for (const name of CABECERAS_DE_CLAVE) delete request.headers[name];
  request.headers["X-Contraplano"] = "1";
  return request;
}

/** Mensaje claro para un error HTTP de la IA o de la nube. */
export function mensajeDeError({ name, status, detail, viaCloud, deLaNube, key }) {
  if (viaCloud && [401, 403, 412, 502].includes(status) && deLaNube) {
    return "Claves en la nube · " + (detail || "el intermediario no respondió (" + status + ").");
  }
  if (status === 401 || status === 403 || /api.key.*(?:invalid|expired)/i.test(detail)) return name + " rechazó la clave o sus permisos. Revisa los ajustes de IA.";
  if (status === 429) return name + " alcanzó el límite de uso. Revisa tu cuota o prueba más tarde.";
  if (status === 404) return "El modelo seleccionado para " + name + " no está disponible. Revísalo en Ajustes de IA.";
  if (status === 524) return name + " tardó demasiado en empezar a responder (524). Vuelve a intentarlo; si se repite, prueba con un video más corto o con otro modelo en Ajustes de IA.";
  if (!detail && [500, 503, 504, 529].includes(status)) return name + " está saturado o tuvo un fallo interno (" + status + "). Espera un momento y vuelve a intentarlo.";
  return detail ? name + " · " + (key ? detail.replaceAll(key, "••••") : detail).slice(0, 250) : name + " devolvió un error (" + status + ").";
}

/**
 * @param {{
 *   ajustes: (proveedor: string) => { key: string, model: string, effort: string },
 *   enNube: (proveedor: string) => boolean,
 *   alUsar?: (proveedor: string, modelo: string, payload: object, proposito: string, busqueda: boolean) => void,
 *   pedir?: typeof fetch,
 *   espera?: number,
 * }} piezas
 */
export function crearIA({ ajustes, enNube, alUsar = () => {}, pedir = (...a) => fetch(...a), espera = 420000 }) {
  /**
   * Pide a la IA un JSON con la forma de `schema`.
   * @returns {Promise<object>}
   */
  async function generar(provider, parts, schema, { googleSearch = false, purpose = "", override = null } = {}) {
    const name = PROVIDERS[provider].name;
    const config = override ? { ...ajustes(provider), ...override } : ajustes(provider);
    const request = aiRequest(provider, config, parts, schema);
    if (googleSearch) request.body.tools = [{ googleSearch: {} }];
    const viaCloud = !config.key && enNube(provider);
    if (viaCloud) porLaNube(request, provider);
    let response;
    try {
      response = await pedir(request.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...request.headers },
        body: JSON.stringify(request.body),
        signal: AbortSignal.timeout(espera),
      });
    } catch (error) {
      throw new Error(error.name === "TimeoutError" ? name + " tardó demasiado. Intenta nuevamente." : "No se pudo conectar con " + name + ". Revisa tu conexión e inténtalo de nuevo.");
    }
    const payload = await response.json().catch(() => null);
    // En la nube, el intermediario responde 200 enseguida y, si la IA falló, manda su código en el cuerpo.
    const relayed = response.ok && Number.isInteger(payload?.contraplanoStatus) ? payload.contraplanoStatus : 0;
    const status = relayed || response.status;
    if (!response.ok || relayed) {
      const detail = String(payload?.error?.message ?? "").trim();
      const deLaNube = (Boolean(relayed) || Boolean(response.headers.get("Content-Type")?.includes("json"))) && !payload?.error?.status && !payload?.error?.type;
      throw new Error(mensajeDeError({ name, status, detail, viaCloud, deLaNube, key: config.key }));
    }
    // Respuesta 200 sin un JSON completo: la conexión se cortó mientras llegaba (por la nube, la IA pudo terminar y cobrar).
    // Pasa sobre todo en el teléfono si se apaga la pantalla o se cambia de app (20-dic-2026, prompts de «Genesis 1»).
    if (!payload || typeof payload !== "object") {
      throw new Error("La respuesta de " + name + " no llegó completa a este dispositivo: se cortó la conexión mientras llegaba (por ejemplo, si se apagó la pantalla o cambiaste de app). Intenta nuevamente con la app abierta.");
    }
    alUsar(provider, config.model, payload, purpose, googleSearch);
    const { text, truncated, refused } = decodeAiResponse(provider, payload);
    if (refused) throw new Error(name + " rechazó la solicitud por sus políticas de contenido. Revisa el relato o prueba con otro modelo en Ajustes de IA.");
    if (truncated) throw new Error(name + " cortó la respuesta. Vuelve a intentarlo o selecciona otro modelo en Ajustes de IA.");
    // Con respuesta JSON, Gemini puede buscar sin citar fuentes: basta con que haya hecho búsquedas.
    const grounding = payload?.candidates?.[0]?.groundingMetadata;
    if (googleSearch && !grounding?.groundingChunks?.length && !grounding?.webSearchQueries?.length && !grounding?.searchEntryPoint) {
      throw new Error("Gemini respondió sin buscar en Google, así que no se puede confiar en los BPM. Intenta buscar de nuevo.");
    }
    try {
      const result = JSON.parse(text);
      if (result && typeof result === "object" && !Array.isArray(result)) return result;
    } catch {
      /* Un solo mensaje para resultado ausente o mal formado. */
    }
    throw new Error(name + " no devolvió un resultado utilizable. Intenta nuevamente.");
  }

  /** El pedido armado para que la nube lo mande por su cuenta (trabajos en la nube): ruta del proveedor y cuerpo, sin clave. */
  function pedidoParaLaNube(provider, parts, schema, { override = null } = {}) {
    const config = override ? { ...ajustes(provider), ...override } : ajustes(provider);
    const request = aiRequest(provider, { ...config, key: "" }, parts, schema);
    const destino = new URL(request.url);
    return { ruta: destino.pathname, cuerpo: request.body };
  }

  return { generar, pedidoParaLaNube };
}
