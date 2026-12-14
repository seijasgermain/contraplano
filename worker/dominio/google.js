// Entrar con Google: reglas puras (sin red ni base de datos). Se prueban en tests/worker/google.test.js.
// Flujo OpenID Connect con código, PKCE (S256), state y nonce de un solo uso.

export const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
export const EMISORES = ["https://accounts.google.com", "accounts.google.com"];
// Solo datos básicos: nombre, correo y foto. Son permisos no sensibles (Google no exige verificar la app).
export const ALCANCE = "openid email profile";

/** Dirección a la que se manda a la persona para elegir su cuenta de Google. */
export function urlDeGoogle({ clientId, redirectUri, state, nonce, challenge }) {
  const url = new URL(GOOGLE_AUTH);
  url.search = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri, response_type: "code", scope: ALCANCE,
    state, nonce, code_challenge: challenge, code_challenge_method: "S256", prompt: "select_account",
  }).toString();
  return url.href;
}

/** Lee el contenido de un id_token (JWT). Devuelve null si no tiene forma de JWT. */
export function leerIdToken(idToken) {
  const partes = String(idToken || "").split(".");
  if (partes.length !== 3) return null;
  try {
    const texto = atob(partes[1].replace(/-/g, "+").replace(/_/g, "/"));
    const datos = JSON.parse(new TextDecoder().decode(Uint8Array.from(texto, (c) => c.charCodeAt(0))));
    return datos && typeof datos === "object" ? datos : null;
  } catch {
    return null;
  }
}

/**
 * Comprueba que el id_token sea de Google, para Contraplano, vigente, de este intento y con el correo verificado.
 * El token llega directo de Google por HTTPS a cambio del código y del secreto (no pasa por el navegador),
 * así que basta comprobar estos datos (OpenID Connect Core 3.1.3.7).
 * @returns {string} "" si vale, o el motivo.
 */
export function problemaIdToken(datos, { clientId, nonce, ahora }) {
  if (!datos) return "Google no devolvió quién eres.";
  if (!EMISORES.includes(datos.iss)) return "La respuesta no viene de Google.";
  const audiencia = Array.isArray(datos.aud) ? datos.aud : [datos.aud];
  if (!audiencia.includes(clientId)) return "La respuesta de Google no es para Contraplano.";
  if (!Number.isFinite(datos.exp) || datos.exp < ahora - 60) return "La respuesta de Google venció. Vuelve a intentarlo.";
  if (!nonce || datos.nonce !== nonce) return "La respuesta de Google no corresponde a este intento. Vuelve a intentarlo.";
  if (typeof datos.sub !== "string" || !datos.sub) return "Google no devolvió quién eres.";
  if (datos.email_verified !== true || typeof datos.email !== "string") return "Tu cuenta de Google no tiene un correo verificado.";
  return "";
}

/**
 * Qué hacer con una persona que Google ya identificó.
 * @param {{ porGoogle: object|null, porEmail: object|null, invitacion: object|null, hayUsuarios: boolean, puedeSerPrimeraAdmin: boolean, sub: string }} c
 * @returns {{ accion: "entrar"|"vincular"|"crear-invitada"|"crear-admin"|"rechazar", usuario?: object, motivo?: string }}
 */
export function decidirEntrada({ porGoogle, porEmail, invitacion, hayUsuarios, puedeSerPrimeraAdmin, sub }) {
  const usuario = porGoogle || porEmail;
  if (usuario) {
    if (!usuario.activo) return { accion: "rechazar", motivo: "desactivada" };
    // Un correo que ya tiene otra cuenta de Google unida no se puede tomar con una distinta.
    if (!porGoogle && usuario.google_sub && usuario.google_sub !== sub) return { accion: "rechazar", motivo: "otra-google" };
    return { accion: porGoogle ? "entrar" : "vincular", usuario };
  }
  if (invitacion) return { accion: "crear-invitada" };
  if (!hayUsuarios && puedeSerPrimeraAdmin) return { accion: "crear-admin" };
  return { accion: "rechazar", motivo: hayUsuarios ? "sin-invitacion" : "sin-permiso" };
}

