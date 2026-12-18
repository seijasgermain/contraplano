import { aiCost } from "../../compartido/precios.js";
import { json } from "../comun/respuestas.js";
import { LONG_CALLS, keepAlive, streamRequest } from "./streaming.js";

// Muestra de 30 s de una canción de Deezer, para medir su tempo en el navegador. La URL sale de la ficha
// de la canción en Deezer y solo se aceptan sus servidores de audio, así que no sirve como proxy abierto.
async function deezerPreview(path) {
  const id = path.split("/")[2];
  const track = await fetch("https://api.deezer.com/track/" + id).then(response => response.ok ? response.json() : null).catch(() => null);
  let target;
  try { target = new URL(track?.preview || ""); } catch { target = null; }
  if (!target || target.protocol !== "https:" || !/(?:^|\.)dzcdn\.net$/.test(target.hostname)) return json({ error: { message: "Esa canción no tiene muestra de audio en Deezer." } }, 404);
  const audio = await fetch(target);
  if (!audio.ok) return json({ error: { message: "Deezer no entregó la muestra de audio." } }, 502);
  return new Response(audio.body, { headers: { "Content-Type": audio.headers.get("Content-Type") || "audio/mpeg", "Cache-Control": "no-store" } });
}

// Descarga el archivo generado por WaveSpeed (imagen o video) a partir del id de la predicción:
// la URL sale de la propia respuesta de WaveSpeed, así que esto no sirve como proxy abierto.
async function wavespeedMedia(path, key) {
  const [, , id, n] = path.split("/");
  const result = await fetch("https://api.wavespeed.ai/api/v3/predictions/" + id + "/result", { headers: { Authorization: "Bearer " + key } });
  if (!result.ok) return new Response(result.body, { status: result.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const data = (await result.json().catch(() => null))?.data;
  const target = data?.status === "completed" ? data.outputs?.[Number(n)] : "";
  if (typeof target !== "string" || !/^https:\/\/[^/?#\s]+\//.test(target)) return json({ error: { message: "Ese resultado todavía no tiene un archivo." } }, 404);
  const file = await fetch(target);
  const type = (file.headers.get("Content-Type") || "").split(";")[0].trim();
  const guessed = /\.png(?:$|\?)/i.test(target) ? "image/png" : /\.jpe?g(?:$|\?)/i.test(target) ? "image/jpeg" : /\.webp(?:$|\?)/i.test(target) ? "image/webp" : /\.mp4(?:$|\?)/i.test(target) ? "video/mp4" : "";
  const mime = /^(?:image|video)\//.test(type) ? type : guessed;
  if (!file.ok || !mime) return json({ error: { message: "No se pudo descargar el archivo generado." } }, 502);
  return new Response(file.body, { status: 200, headers: { "Content-Type": mime, "Cache-Control": "no-store" } });
}

// Descarga el video de una generación de Sand AI: pide la generación (la URL vence en 60 min) y baja su videoUrl.
// La URL sale de la propia respuesta de Sand AI, así que esto no sirve como proxy abierto.
async function sandMedia(path, key) {
  const id = path.split("/")[2];
  const result = await fetch("https://api.sand.ai/v2/generations/" + id, { headers: { Authorization: "Bearer " + key } });
  if (!result.ok) return new Response(result.body, { status: result.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const data = await result.json().catch(() => null);
  const target = data?.status === "succeeded" ? data.output?.videoUrl : "";
  if (typeof target !== "string" || !/^https:\/\/[^/?#\s]+\//.test(target)) return json({ error: { message: "Esa toma todavía no tiene un video." } }, 404);
  const file = await fetch(target);
  if (!file.ok) return json({ error: { message: "No se pudo descargar el video de Sand AI." } }, 502);
  return new Response(file.body, { status: 200, headers: { "Content-Type": "video/mp4", "Cache-Control": "no-store" } });
}

// Reenvía la llamada de la app al servicio externo con la clave guardada en la nube.
// La ruta y el método ya fueron comprobados contra la lista de servicios permitidos.
// Con cuentas, el gasto de texto (Gemini, Claude, OpenAI) se calcula con los tokens de la respuesta y se entrega a
// alGastar({ proveedor, modelo, costo, detalle }), que lo anota al usuario (el proxy no sabe de cuentas).
export async function forward(request, env, ctx, url, match, upstream, method, alGastar = null) {
  const key = upstream.secret(env);
  if (!key) return json({ error: { message: "No hay una clave guardada en la nube para " + match[1] + "." } }, 412);
  if (match[1] === "wavespeed" && match[2].startsWith("/media/")) return wavespeedMedia(match[2], key);
  if (match[1] === "sand" && match[2].startsWith("/media/")) return sandMedia(match[2], key);
  if (match[1] === "deezer" && match[2].startsWith("/preview/")) return deezerPreview(match[2]);

  const target = new URL(upstream.origin + match[2]);
  for (const [name, value] of url.searchParams) if (name !== "key") target.searchParams.append(name, value);
  const headers = new Headers();
  if (request.headers.get("Content-Type")) headers.set("Content-Type", request.headers.get("Content-Type"));
  for (const name of upstream.pass || []) if (request.headers.get(name)) headers.set(name, request.headers.get(name));
  upstream.auth(headers, key);

  if (LONG_CALLS.has(match[1])) {
    let body;
    try { body = JSON.parse(await request.text()); } catch { body = null; }
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: { message: "Solicitud no válida." } }, 400);
    streamRequest(match[1], target, body);
    headers.set("Content-Type", "application/json");
    const modelo = match[1] === "gemini" ? (match[2].match(/\/models\/([^:/]+):/) || [])[1] || "" : String(body.model || "");
    const medir = alGastar ? async (payload) => {
      const { cost } = aiCost(match[1], modelo, payload, new Date().toISOString());
      // Sin precio conocido se anota 0 para que quede el registro; el detalle lo dice.
      await Promise.resolve(alGastar({ proveedor: match[1], modelo, costo: cost ?? 0, detalle: cost === null ? "modelo sin precio en la tabla" : "" })).catch(() => {});
    } : null;
    return keepAlive(fetch(target, { method, headers, body: JSON.stringify(body) }), ctx, match[1], medir);
  }
  const response = await fetch(target, {
    method,
    headers,
    body: method === "GET" ? undefined : request.body,
  });
  const out = new Headers({ "Content-Type": response.headers.get("Content-Type") || "application/json", "Cache-Control": "no-store" });
  for (const name of upstream.expose || []) if (response.headers.get(name)) out.set(name, response.headers.get(name));
  return new Response(response.body, { status: response.status, headers: out });
}
