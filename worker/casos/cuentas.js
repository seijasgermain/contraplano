// Cuentas propias de la app: contraseñas, sesiones y enlaces de un solo uso (invitación o cambio de clave).
// Las contraseñas y los tokens nunca se guardan tal cual: solo su huella.
import { asegurarEsquema } from "../datos/esquema.js";

export const COOKIE = "cp_sesion";
const DIA = 86400;
export const SESION_DIAS = 30;
export const FALLOS_MAX = 5;
export const BLOQUEO_SEGUNDOS = 15 * 60;
export const CLAVE_MIN = 10;
// Cloudflare Workers admite como máximo 100.000 vueltas de PBKDF2.
const VUELTAS = 100000;

const ahora = () => Math.floor(Date.now() / 1000);
const texto = new TextEncoder();

export const cuentasActivas = (env) => Boolean(env.DB);

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function tokenAleatorio(bytes = 32) {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function huella(valor) {
  return b64url(await crypto.subtle.digest("SHA-256", texto.encode(valor)));
}

export async function hashClave(clave, sal) {
  const llave = await crypto.subtle.importKey("raw", texto.encode(clave), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: texto.encode(sal), iterations: VUELTAS }, llave, 256);
  return b64url(bits);
}

// Compara sin revelar por el tiempo cuántos caracteres coinciden.
export function iguales(a, b) {
  const x = texto.encode(String(a));
  const y = texto.encode(String(b));
  let diferencia = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diferencia |= (x[i] || 0) ^ (y[i] || 0);
  return diferencia === 0;
}

export const normalizarEmail = (email) => String(email || "").trim().toLowerCase();
export const emailValido = (email) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email);

export function problemaClave(clave) {
  if (typeof clave !== "string" || clave.length < CLAVE_MIN) return "La contraseña debe tener al menos " + CLAVE_MIN + " caracteres.";
  if (clave.length > 200) return "La contraseña es demasiado larga.";
  return "";
}

// Lo que el navegador puede saber de un usuario (nunca la huella de la clave).
export const publico = (fila) => fila && ({
  id: fila.id, email: fila.email, nombre: fila.nombre, rol: fila.rol,
  limite_usd: fila.limite_usd ?? null, activo: Boolean(fila.activo),
  // Formas de entrar que tiene la cuenta (Google y, de respaldo, contraseña).
  google: Boolean(fila.google_sub), clave: Boolean(fila.clave_hash),
});

export async function contarUsuarios(env) {
  await asegurarEsquema(env.DB);
  return (await env.DB.prepare("SELECT COUNT(*) AS n FROM usuarios").first("n")) || 0;
}

// Sin contraseña (entra con Google): la huella queda vacía y entrar con contraseña nunca coincide.
export async function crearUsuario(env, { email, nombre = "", rol = "usuario", clave = "", limite_usd = null, google_sub = null }) {
  await asegurarEsquema(env.DB);
  const id = crypto.randomUUID();
  const sal = clave ? tokenAleatorio(16) : "";
  const hash = clave ? await hashClave(clave, sal) : "";
  await env.DB.prepare("INSERT INTO usuarios (id, email, nombre, rol, clave_hash, clave_sal, limite_usd, creado, ultimo_acceso, google_sub) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, normalizarEmail(email), String(nombre).trim().slice(0, 80), rol, hash, sal, limite_usd, ahora(), ahora(), google_sub).run();
  return env.DB.prepare("SELECT * FROM usuarios WHERE id = ?").bind(id).first();
}

export async function usuarioPorEmail(env, email) {
  await asegurarEsquema(env.DB);
  return env.DB.prepare("SELECT * FROM usuarios WHERE email = ?").bind(normalizarEmail(email)).first();
}

export async function usuarioPorId(env, id) {
  await asegurarEsquema(env.DB);
  return env.DB.prepare("SELECT * FROM usuarios WHERE id = ?").bind(id).first();
}

// La primera administradora hereda la conexión de Drive que la app tenía antes de las cuentas.
export async function heredarDrive(env, usuarioId) {
  if (!env.CONTRAPLANO) return;
  const anterior = await env.CONTRAPLANO.get("google:refresh");
  if (!anterior) return;
  await env.CONTRAPLANO.put("google:refresh:" + usuarioId, anterior);
  await env.CONTRAPLANO.delete("google:refresh");
}

export async function usuarioPorGoogle(env, sub) {
  await asegurarEsquema(env.DB);
  return env.DB.prepare("SELECT * FROM usuarios WHERE google_sub = ?").bind(String(sub)).first();
}

// Une la cuenta de Google a la persona (misma cuenta, otra forma de entrar) y anota el acceso.
export async function entroConGoogle(env, usuarioId, sub) {
  await env.DB.prepare("UPDATE usuarios SET google_sub = ?, fallos = 0, bloqueado_hasta = 0, ultimo_acceso = ? WHERE id = ?").bind(String(sub), ahora(), usuarioId).run();
}

// Comprueba correo y contraseña. Tras FALLOS_MAX intentos fallidos, la cuenta espera BLOQUEO_SEGUNDOS.
export async function comprobarClave(env, email, clave) {
  const usuario = await usuarioPorEmail(env, email);
  if (!usuario) {
    await hashClave(String(clave || ""), "sin-usuario"); // mismo tiempo de respuesta exista o no la cuenta
    return { error: "Correo o contraseña incorrectos." };
  }
  if (usuario.bloqueado_hasta > ahora()) return { error: "Demasiados intentos. Espera unos minutos y vuelve a intentarlo." };
  const ok = iguales(await hashClave(String(clave || ""), usuario.clave_sal), usuario.clave_hash);
  if (!ok) {
    const fallos = usuario.fallos + 1;
    const bloqueo = fallos >= FALLOS_MAX ? ahora() + BLOQUEO_SEGUNDOS : 0;
    await env.DB.prepare("UPDATE usuarios SET fallos = ?, bloqueado_hasta = ? WHERE id = ?").bind(bloqueo ? 0 : fallos, bloqueo, usuario.id).run();
    return { error: bloqueo ? "Demasiados intentos. Espera unos minutos y vuelve a intentarlo." : "Correo o contraseña incorrectos." };
  }
  if (!usuario.activo) return { error: "Esta cuenta está desactivada. Habla con quien administra Contraplano." };
  await env.DB.prepare("UPDATE usuarios SET fallos = 0, bloqueado_hasta = 0, ultimo_acceso = ? WHERE id = ?").bind(ahora(), usuario.id).run();
  return { usuario };
}

export async function cambiarClave(env, usuarioId, clave) {
  const sal = tokenAleatorio(16);
  await env.DB.prepare("UPDATE usuarios SET clave_hash = ?, clave_sal = ?, fallos = 0, bloqueado_hasta = 0 WHERE id = ?").bind(await hashClave(clave, sal), sal, usuarioId).run();
}

// ---------- Sesiones ----------
export function cookieSesion(token, maxAge = SESION_DIAS * DIA) {
  return COOKIE + "=" + token + "; Path=/; Max-Age=" + maxAge + "; HttpOnly; Secure; SameSite=Lax";
}

export async function abrirSesion(env, usuarioId, agente = "") {
  const token = tokenAleatorio();
  const momento = ahora();
  await env.DB.prepare("INSERT INTO sesiones (token_hash, usuario_id, creada, vence, agente) VALUES (?, ?, ?, ?, ?)")
    .bind(await huella(token), usuarioId, momento, momento + SESION_DIAS * DIA, String(agente).slice(0, 200)).run();
  return token;
}

function tokenDeCookie(request) {
  const match = (request.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([A-Za-z0-9_-]{20,100})"));
  return match ? match[1] : "";
}

// Devuelve { usuario, renovar } o null. Renueva la sesión cuando le queda menos de la mitad.
export async function leerSesion(request, env) {
  const token = tokenDeCookie(request);
  if (!token) return null;
  await asegurarEsquema(env.DB);
  const hash = await huella(token);
  const fila = await env.DB.prepare("SELECT s.vence, u.* FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = ?").bind(hash).first();
  if (!fila) return null;
  const momento = ahora();
  if (fila.vence < momento || !fila.activo) {
    await env.DB.prepare("DELETE FROM sesiones WHERE token_hash = ?").bind(hash).run();
    return null;
  }
  const { vence, ...usuario } = fila;
  let renovar = "";
  if (vence - momento < (SESION_DIAS * DIA) / 2) {
    await env.DB.prepare("UPDATE sesiones SET vence = ? WHERE token_hash = ?").bind(momento + SESION_DIAS * DIA, hash).run();
    renovar = cookieSesion(token);
  }
  return { usuario, renovar, hash };
}

export async function cerrarSesion(request, env) {
  const token = tokenDeCookie(request);
  if (token) await env.DB.prepare("DELETE FROM sesiones WHERE token_hash = ?").bind(await huella(token)).run();
}

export async function cerrarTodas(env, usuarioId) {
  await env.DB.prepare("DELETE FROM sesiones WHERE usuario_id = ?").bind(usuarioId).run();
}

// ---------- Enlaces de un solo uso ----------
export const VENCE_INVITACION = 7 * DIA;
export const VENCE_CLAVE = DIA;

export async function crearEnlace(env, { tipo, email, usuarioId = null, rol = "usuario", limite_usd = null }) {
  await asegurarEsquema(env.DB);
  const token = tokenAleatorio();
  const momento = ahora();
  // Un enlace nuevo anula los anteriores sin usar del mismo tipo y correo.
  await env.DB.prepare("DELETE FROM enlaces WHERE tipo = ? AND email = ? AND usado IS NULL").bind(tipo, normalizarEmail(email)).run();
  await env.DB.prepare("INSERT INTO enlaces (token_hash, tipo, email, usuario_id, rol, limite_usd, creado, vence) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(await huella(token), tipo, normalizarEmail(email), usuarioId, rol, limite_usd, momento, momento + (tipo === "clave" ? VENCE_CLAVE : VENCE_INVITACION)).run();
  return token;
}

export async function leerEnlace(env, token) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(String(token || ""))) return null;
  await asegurarEsquema(env.DB);
  const fila = await env.DB.prepare("SELECT * FROM enlaces WHERE token_hash = ?").bind(await huella(token)).first();
  if (!fila || fila.usado || fila.vence < ahora()) return null;
  return fila;
}

// Invitación vigente para un correo (para quien entra con Google sin abrir el enlace).
export async function invitacionVigente(env, email) {
  await asegurarEsquema(env.DB);
  return env.DB.prepare("SELECT * FROM enlaces WHERE tipo = 'invitacion' AND email = ? AND usado IS NULL AND vence >= ? ORDER BY creado DESC LIMIT 1")
    .bind(normalizarEmail(email), ahora()).first();
}

// Marca usada una invitación ya leída (por su huella). false si otra petición la usó antes.
export async function gastarInvitacion(env, tokenHash) {
  const resultado = await env.DB.prepare("UPDATE enlaces SET usado = ? WHERE token_hash = ? AND usado IS NULL").bind(ahora(), tokenHash).run();
  return resultado.meta.changes === 1;
}

export async function gastarEnlace(env, token) {
  const resultado = await env.DB.prepare("UPDATE enlaces SET usado = ? WHERE token_hash = ? AND usado IS NULL").bind(ahora(), await huella(token)).run();
  return resultado.meta.changes === 1;
}
