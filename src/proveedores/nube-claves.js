// Qué claves guarda la nube (sin verlas nunca: el intermediario solo dice sí o no por servicio).
import { plain as plano } from "../dominio/texto.js";
const SERVICIOS = ["gemini", "claude", "openai", "youtube", "getsongbpm", "deezer", "elevenlabs", "wavespeed", "sand"];

/**
 * @returns {Promise<{ claves: Record<string, boolean> | null, error: string, simulado?: boolean }>}
 *   claves es null si no hay intermediario (la app abierta como archivo o sin la nube); error explica un fallo.
 */
export async function leerClavesNube({ pedir = (...a) => fetch(...a) } = {}) {
  const response = await pedir("/api/keys", { headers: { "X-Contraplano": "1" }, credentials: "same-origin", redirect: "manual", signal: AbortSignal.timeout(10000) });
  const esJson = Boolean(response.headers.get("Content-Type")?.includes("json"));
  if (response.type === "opaqueredirect") return { claves: null, error: "la sesión de Cloudflare Access venció. Recarga la página." };
  if (!response.ok) {
    const error = esJson ? plano((await response.json().catch(() => null))?.error?.message) || "el servidor respondió " + response.status + "." : "";
    return { claves: null, error };
  }
  if (!esJson) return { claves: null, error: "" };
  const found = await response.json();
  // simulado: el Worker (staging) responde con ejemplos y no gasta.
  return { claves: Object.fromEntries(SERVICIOS.map(name => [name, found?.[name] === true])), error: "", simulado: found?.simulado === true };
}
