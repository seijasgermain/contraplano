// Prueba una clave de servicio con una llamada que no cuesta (lista de modelos, saldo o una consulta mínima).
import { leerPrueba } from "../dominio/claves-servicio.js";

const PRUEBAS = {
  gemini: (clave) => ["https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { "x-goog-api-key": clave }],
  claude: (clave) => ["https://api.anthropic.com/v1/models?limit=1", { "x-api-key": clave, "anthropic-version": "2023-06-01" }],
  openai: (clave) => ["https://api.openai.com/v1/models", { Authorization: "Bearer " + clave }],
  wavespeed: (clave) => ["https://api.wavespeed.ai/api/v3/balance", { Authorization: "Bearer " + clave }],
  sand: (clave) => ["https://api.sand.ai/v1/balance", { Authorization: "Bearer " + clave }],
  elevenlabs: (clave) => ["https://api.elevenlabs.io/v1/user/subscription", { "xi-api-key": clave }],
  youtube: (clave) => ["https://www.googleapis.com/youtube/v3/videos?part=id&id=dQw4w9WgXcQ", { "x-goog-api-key": clave }],
  getsongbpm: (clave) => ["https://api.getsongbpm.com/search/?type=song&lookup=hello", { "X-API-KEY": clave }],
};

/** "funciona" · "sin-saldo" · "rechazada" · "" (no se pudo comprobar). En modo simulado no sale a internet. */
export async function probarClave(servicio, clave, { simulado = false } = {}) {
  if (simulado) return "funciona";
  const prueba = PRUEBAS[servicio];
  if (!prueba) return "";
  const [url, headers] = prueba(clave);
  try {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
    const cuerpo = await response.json().catch(() => null);
    return leerPrueba(servicio, response.status, cuerpo);
  } catch {
    return "";
  }
}
