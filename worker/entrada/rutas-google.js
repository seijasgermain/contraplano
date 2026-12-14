// Entrar con Google (/api/auth/google y /api/auth/google/vuelta). Son navegaciones del navegador, no llamadas de la app.
// Solo por invitación: Google confirma el correo y la nube lo compara con las cuentas y las invitaciones vigentes.
import { abrirSesion, contarUsuarios, cookieSesion, crearUsuario, entroConGoogle, gastarInvitacion, heredarDrive, invitacionVigente, normalizarEmail, tokenAleatorio, usuarioPorEmail, usuarioPorGoogle } from "../casos/cuentas.js";
import { decidirEntrada, leerIdToken, problemaIdToken, urlDeGoogle } from "../dominio/google.js";
import { cambiarCodigo, googleListo, retoPkce } from "../proveedores/google.js";

const COOKIE_INTENTO = "cp_google";
const RUTA_INTENTO = "/api/auth/google";
const intentoCookie = (valor, maxAge) => COOKIE_INTENTO + "=" + valor + "; Path=" + RUTA_INTENTO + "; Max-Age=" + maxAge + "; HttpOnly; Secure; SameSite=Lax";
const redirectUri = (url) => url.origin + "/api/auth/google/vuelta";

function irA(url, destino, cookies = []) {
  const response = new Response(null, { status: 302, headers: { Location: new URL(destino, url.origin).href, "Cache-Control": "no-store" } });
  for (const cookie of cookies) response.headers.append("Set-Cookie", cookie);
  return response;
}

const volverCon = (url, motivo) => irA(url, "/?google=" + encodeURIComponent(motivo), [intentoCookie("", 0)]);

function intentoDeCookie(request) {
  const match = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)cp_google=([A-Za-z0-9_-]{20,100})\.([A-Za-z0-9_-]{20,100})\.([A-Za-z0-9_-]{43,128})/);
  return match ? { state: match[1], nonce: match[2], verifier: match[3] } : null;
}

/**
 * @param {{ accesoOk: boolean }} contexto
 * @returns {Promise<Response|null>} null si la ruta no es de Google.
 */
export async function handleGoogle(request, env, url, contexto) {
  if (request.method !== "GET") return null;
  if (url.pathname === "/api/auth/google") {
    if (!googleListo(env)) return volverCon(url, "sin-configurar");
    const state = tokenAleatorio(24), nonce = tokenAleatorio(24), verifier = tokenAleatorio(48);
    const destino = urlDeGoogle({ clientId: env.GOOGLE_CLIENT_ID, redirectUri: redirectUri(url), state, nonce, challenge: await retoPkce(verifier) });
    return irA(url, destino, [intentoCookie(state + "." + nonce + "." + verifier, 600)]);
  }
  if (url.pathname !== "/api/auth/google/vuelta") return null;

  const intento = intentoDeCookie(request);
  if (url.searchParams.get("error")) return volverCon(url, "cancelado");
  if (!intento || url.searchParams.get("state") !== intento.state || !url.searchParams.get("code")) return volverCon(url, "fallo");
  const { ok, idToken } = await cambiarCodigo(env, { code: url.searchParams.get("code"), redirectUri: redirectUri(url), verifier: intento.verifier });
  if (!ok) return volverCon(url, "fallo");
  const datos = leerIdToken(idToken);
  if (problemaIdToken(datos, { clientId: env.GOOGLE_CLIENT_ID, nonce: intento.nonce, ahora: Math.floor(Date.now() / 1000) })) return volverCon(url, "fallo");

  const email = normalizarEmail(datos.email);
  const porGoogle = await usuarioPorGoogle(env, datos.sub);
  const porEmail = porGoogle ? null : await usuarioPorEmail(env, email);
  const invitacion = porGoogle || porEmail ? null : await invitacionVigente(env, email);
  const hayUsuarios = (await contarUsuarios(env)) > 0;
  const puedeSerPrimeraAdmin = contexto.accesoOk || Boolean(env.ADMIN_EMAIL && normalizarEmail(env.ADMIN_EMAIL) === email);
  const decision = decidirEntrada({ porGoogle, porEmail, invitacion, hayUsuarios, puedeSerPrimeraAdmin, sub: datos.sub });

  let usuario = decision.usuario || null;
  const nombre = String(datos.name || "").slice(0, 80);
  if (decision.accion === "rechazar") return volverCon(url, decision.motivo);
  if (decision.accion === "entrar" || decision.accion === "vincular") await entroConGoogle(env, usuario.id, datos.sub);
  if (decision.accion === "crear-invitada") {
    if (!(await gastarInvitacion(env, invitacion.token_hash))) return volverCon(url, "fallo");
    usuario = await crearUsuario(env, { email, nombre, rol: invitacion.rol, limite_usd: invitacion.limite_usd, google_sub: datos.sub });
  }
  if (decision.accion === "crear-admin") {
    usuario = await crearUsuario(env, { email, nombre, rol: "admin", limite_usd: null, google_sub: datos.sub });
    await heredarDrive(env, usuario.id);
  }
  const token = await abrirSesion(env, usuario.id, request.headers.get("User-Agent") || "");
  return irA(url, "/", [intentoCookie("", 0), cookieSesion(token)]);
}
