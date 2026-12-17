// Modo simulado: con SIMULADO=si el intermediario NO llama a ningún servicio de pago; responde él mismo
// con datos de ejemplo (dominio/simulado.js) y archivos de muestra de /simulado/. Pensado para staging.
import { json } from "../comun/respuestas.js";
import { archivoDeTrabajo, datosDeIA, idDeTrabajo, leerPedidoIA, respuestaDeIA, segundosDeAudio, wavDeTono, youtubeDeEjemplo } from "../dominio/simulado.js";

export const simulado = (env) => String(env.SIMULADO || "").toLowerCase() === "si";

const VOCES = [
  { voice_id: "SimuladaVozA01", name: "Voz simulada A", labels: { gender: "female", accent: "latino" }, verified_languages: [{ language: "es" }, { language: "en" }] },
  { voice_id: "SimuladaVozB02", name: "Voz simulada B", labels: { gender: "male", accent: "neutral" }, verified_languages: [{ language: "es" }, { language: "en" }] },
];

async function cuerpoJSON(request) {
  try { return await request.clone().json(); } catch { return null; }
}

async function archivo(env, url, ruta, mime) {
  const respuesta = await env.ASSETS.fetch(new URL(ruta, url));
  return new Response(respuesta.body, { status: respuesta.ok ? 200 : 404, headers: { "Content-Type": mime, "Cache-Control": "no-store" } });
}

/** Respuesta simulada para /api/ai/<servicio><ruta>. */
export async function responderSimulado(request, env, url, servicio, ruta) {
  if (servicio === "gemini" || servicio === "claude" || servicio === "openai") {
    const cuerpo = await cuerpoJSON(request);
    const { esquema, texto } = leerPedidoIA(servicio, cuerpo);
    const conBusqueda = Array.isArray(cuerpo?.tools) && cuerpo.tools.some((tool) => tool?.googleSearch || tool?.google_search);
    return json(respuestaDeIA(servicio, datosDeIA(esquema, texto), conBusqueda));
  }
  if (servicio === "wavespeed") {
    if (ruta === "/api/v3/balance") return json({ code: 200, data: { balance: 999 } });
    if (ruta === "/api/v3/media/upload/binary") return json({ code: 200, data: { download_url: "https://simulado.invalid/simulado/imagen-16x9.png" } });
    const resultado = ruta.match(/^\/api\/v3\/predictions\/([A-Za-z0-9_-]+)\/result$/);
    if (resultado) {
      const { ruta: muestra } = archivoDeTrabajo(resultado[1]);
      return json({ code: 200, data: { id: resultado[1], status: "completed", outputs: ["https://simulado.invalid" + muestra] } });
    }
    const media = ruta.match(/^\/media\/([A-Za-z0-9_-]+)\/\d$/);
    if (media) {
      const { ruta: muestra, mime } = archivoDeTrabajo(media[1]);
      return archivo(env, url, muestra, mime);
    }
    return json({ code: 200, data: { id: idDeTrabajo(ruta, await cuerpoJSON(request)), status: "created" } });
  }
  if (servicio === "elevenlabs") {
    if (ruta === "/v2/voices") return json({ voices: VOCES, has_more: false });
    if (ruta === "/v1/user/subscription") return json({ tier: "simulado", character_count: 0, character_limit: 1000000 });
    const segundos = segundosDeAudio(ruta, await cuerpoJSON(request));
    return new Response(wavDeTono(segundos, ruta.startsWith("/v1/music") ? 330 : 220), { headers: { "Content-Type": "audio/wav", "character-cost": "0", "Cache-Control": "no-store" } });
  }
  if (servicio === "youtube") return json(youtubeDeEjemplo(ruta, url.searchParams));
  if (servicio === "getsongbpm") return json({ tempo: [] });
  if (servicio === "deezer") return json(ruta.startsWith("/track/") ? { id: 1, bpm: 0 } : { data: [] });
  return json({ error: { message: "Servicio no simulado." } }, 404);
}
