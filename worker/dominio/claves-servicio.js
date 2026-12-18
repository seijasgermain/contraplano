// Claves de los servicios de IA que la administración maneja desde la app (Administración › Claves de servicios).
// Reglas puras: qué servicios hay, qué variable de Cloudflare reemplazan y cómo leer la prueba de cada clave.

export const SERVICIOS = {
  gemini: { nombre: "Gemini", variable: "GEMINI_API_KEY" },
  claude: { nombre: "Claude", variable: "ANTHROPIC_API_KEY" },
  openai: { nombre: "OpenAI", variable: "OPENAI_API_KEY" },
  wavespeed: { nombre: "WaveSpeed", variable: "WAVESPEED_API_KEY" },
  sand: { nombre: "Sand AI (MAGI-2)", variable: "SAND_API_KEY" },
  elevenlabs: { nombre: "ElevenLabs", variable: "ELEVENLABS_API_KEY" },
  youtube: { nombre: "YouTube", variable: "YOUTUBE_API_KEY" },
  getsongbpm: { nombre: "GetSongBPM", variable: "GETSONGBPM_API_KEY" },
};

export const ESTADOS_CLAVE = ["funciona", "rechazada", "sin-saldo", "sin-probar", "sin-clave"];

/** Últimos 4 caracteres, para reconocer la clave sin mostrarla. */
export const final4 = (clave) => clave ? "…" + String(clave).slice(-4) : "";

/** Una clave pegada: sin espacios ni saltos, largo razonable y solo caracteres de clave. */
export function problemaDeClave(clave) {
  const limpia = String(clave || "").trim();
  if (limpia.length < 12) return "Esa clave es demasiado corta. Copia la clave completa.";
  if (limpia.length > 400) return "Esa clave es demasiado larga.";
  if (!/^[\x21-\x7e]+$/.test(limpia)) return "La clave tiene espacios o caracteres raros. Cópiala de nuevo.";
  return "";
}

/**
 * Qué dice la prueba gratis de una clave: status HTTP y cuerpo (si lo hay).
 * Devuelve "funciona", "sin-saldo", "rechazada" o "" si no se pudo saber (red, servicio caído).
 */
export function leerPrueba(servicio, status, cuerpo) {
  if (status === 401 || status === 403) return "rechazada";
  if (status === 400 && /api.?key|API_KEY_INVALID|invalid.*key/i.test(JSON.stringify(cuerpo || {}))) return "rechazada";
  if (status < 200 || status >= 300) return "";
  if (servicio === "wavespeed") {
    const saldo = Number(cuerpo?.data?.balance);
    return Number.isFinite(saldo) && saldo <= 0 ? "sin-saldo" : "funciona";
  }
  if (servicio === "sand") {
    const saldo = Number(cuerpo?.availableBalance);
    return Number.isFinite(saldo) && saldo <= 0 ? "sin-saldo" : "funciona";
  }
  if (servicio === "elevenlabs") {
    const usados = Number(cuerpo?.character_count), limite = Number(cuerpo?.character_limit);
    return Number.isFinite(usados) && Number.isFinite(limite) && limite > 0 && usados >= limite ? "sin-saldo" : "funciona";
  }
  return "funciona";
}

/** Fila de la tabla + variable de Cloudflare → lo que ve la administración (nunca la clave). */
export function vistaDeClave(servicio, fila, deCloudflare) {
  const apagada = Boolean(fila?.apagada);
  const enApp = Boolean(fila?.cifrada) && !apagada;
  const origen = apagada ? "apagada" : enApp ? "app" : deCloudflare ? "cloudflare" : "ninguna";
  return {
    servicio, nombre: SERVICIOS[servicio].nombre, origen,
    final4: enApp ? fila.final4 : origen === "cloudflare" ? final4(deCloudflare) : "",
    estado: origen === "apagada" || origen === "ninguna" ? "sin-clave" : fila?.estado || "sin-probar",
    cambiada_en: fila?.cambiada_en || null, cambiada_por: fila?.cambiada_por_email || null, revisada_en: fila?.revisada_en || null,
    hayEnCloudflare: Boolean(deCloudflare),
  };
}
