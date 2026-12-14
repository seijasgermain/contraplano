// Entrar con Google en pruebas: recorre ida y vuelta con un Google falso que devuelve un id_token con los datos dados.
import { expect } from "vitest";
import worker from "../../worker/index.js";
import { appRequest, jsonResponse, makeCtx, mockUpstream } from "./helpers.js";

const b64url = (texto) => Buffer.from(texto).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const idTokenFalso = (datos) => b64url(JSON.stringify({ alg: "RS256" })) + "." + b64url(JSON.stringify(datos)) + ".firma";

export const datosGoogle = (env, nonce, extra = {}) => ({
  iss: "https://accounts.google.com", aud: env.GOOGLE_CLIENT_ID, exp: Math.floor(Date.now() / 1000) + 3600, nonce,
  sub: "g-ana", email: "ana@gmail.com", email_verified: true, name: "Ana", ...extra,
});

/**
 * Hace «Entrar con Google». Devuelve { respuesta, ida, cookie (de sesión o ""), destino, llamadas }.
 * cambiar(datos) permite alterar el id_token (otro nonce, otra audiencia…).
 */
export async function entrarConGoogle(env, extra = {}, { cambiar = (d) => d, tokenOk = true, cookieAppSesion = "" } = {}) {
  const llamadas = [];
  let nonce = "";
  mockUpstream((call) => {
    llamadas.push(call);
    if (call.url === "https://oauth2.googleapis.com/token") {
      return tokenOk ? jsonResponse({ id_token: idTokenFalso(cambiar(datosGoogle(env, nonce, extra))) }) : jsonResponse({ error: "invalid_grant" }, 400);
    }
    return jsonResponse({});
  });
  const ida = await worker.fetch(await appRequest("/api/auth/google", { headers: { "X-Contraplano": "" }, origin: null }), env, makeCtx());
  expect(ida.status).toBe(302);
  const google = new URL(ida.headers.get("Location"));
  const intento = (ida.headers.get("Set-Cookie") || "").split(";")[0];
  nonce = google.searchParams.get("nonce");
  const vuelta = await appRequest("/api/auth/google/vuelta?code=codigo&state=" + google.searchParams.get("state"),
    { headers: { "X-Contraplano": "", Cookie: [intento, cookieAppSesion].filter(Boolean).join("; ") }, origin: null });
  const respuesta = await worker.fetch(vuelta, env, makeCtx());
  const cookies = respuesta.headers.getSetCookie();
  const sesion = cookies.find((c) => c.startsWith("cp_sesion=") && !c.includes("Max-Age=0"));
  return { respuesta, ida, google, cookie: sesion ? sesion.split(";")[0] : "", destino: respuesta.headers.get("Location"), llamadas };
}
