// Llave del dispositivo para gastar: crear la llave, firmar con huella, permiso de gasto de 30 días y
// control de la administración (aprobar, renovar, quitar, bloquear todo), con registro de seguridad.
// La comprobación criptográfica (WebAuthn) llega desde las rutas como `webauthn` (proveedores/webauthn.js).
import { asegurarEsquema } from "../datos/esquema.js";
import { huella, tokenAleatorio } from "./cuentas.js";
import {
  FIRMA_GASTO, PERMISO_SEGUNDOS, RETO_SEGUNDOS, activaAlCrear, activaAlFirmar, esGastoGrande, estadoDeLlave, firmaFresca, nombreDeEquipo,
} from "../dominio/llaves.js";

export const COOKIE_GASTO = "cp_gasto";
const adminLibre = (env) => String(env.LLAVE_ADMIN_LIBRE || "").toLowerCase() === "si";
const ahora = () => Math.floor(Date.now() / 1000);

export const MENSAJES = {
  "llave-falta": "Este dispositivo todavía no puede gastar. Actívalo con tu huella o tu cara.",
  "llave-vencida": "El permiso de gasto de este dispositivo venció. Pon tu huella para renovarlo 30 días.",
  "llave-pendiente": "Este dispositivo espera que quien administra Contraplano lo apruebe.",
  "llave-quitada": "Este dispositivo ya no puede gastar: quien administra Contraplano quitó su llave. Actívalo de nuevo y pide que lo aprueben.",
  firma: "Esta operación cuesta más de lo habitual. Confírmala con tu huella o tu cara.",
  "firma-admin": "Confirma con tu huella o tu cara para hacer este cambio.",
};

export function cookieGasto(token, maxAge = PERMISO_SEGUNDOS) {
  return COOKIE_GASTO + "=" + token + "; Path=/; Max-Age=" + maxAge + "; HttpOnly; Secure; SameSite=Strict";
}

function tokenDeCookie(request) {
  const match = (request.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + COOKIE_GASTO + "=([A-Za-z0-9_-]{20,100})"));
  return match ? match[1] : "";
}

export async function auditar(env, usuarioId, accion, detalle = "") {
  await env.DB.prepare("INSERT INTO auditoria (en, usuario_id, accion, detalle) VALUES (?, ?, ?, ?)")
    .bind(ahora(), usuarioId, String(accion).slice(0, 40), String(detalle).slice(0, 200)).run();
}

// ---------- Retos de un solo uso ----------
async function guardarReto(env, usuarioId, tipo, reto) {
  await env.DB.prepare("DELETE FROM retos WHERE vence < ?").bind(ahora()).run();
  await env.DB.prepare("INSERT INTO retos (reto, usuario_id, tipo, vence) VALUES (?, ?, ?, ?)").bind(reto, usuarioId, tipo, ahora() + RETO_SEGUNDOS).run();
}

// El reto viaja dentro de clientDataJSON; se busca, se comprueba que sea de esta persona y se borra (un solo uso).
async function tomarReto(env, usuarioId, tipo, respuesta) {
  let reto;
  try {
    const texto = atob(String(respuesta?.response?.clientDataJSON || "").replace(/-/g, "+").replace(/_/g, "/"));
    reto = JSON.parse(texto).challenge || "";
  } catch { reto = ""; }
  if (!/^[A-Za-z0-9_-]{16,200}$/.test(reto)) return "";
  const fila = await env.DB.prepare("SELECT * FROM retos WHERE reto = ?").bind(reto).first();
  await env.DB.prepare("DELETE FROM retos WHERE reto = ?").bind(reto).run();
  if (!fila || fila.usuario_id !== usuarioId || fila.tipo !== tipo || fila.vence < ahora()) return "";
  return reto;
}

const llavesDe = async (env, usuarioId) => (await env.DB.prepare("SELECT * FROM llaves WHERE usuario_id = ? AND estado != 'quitada'").bind(usuarioId).all()).results;

async function abrirPermiso(env, llave, sesionHash) {
  const token = tokenAleatorio();
  const momento = ahora();
  await env.DB.prepare("DELETE FROM permisos_gasto WHERE llave_id = ? AND sesion_hash = ?").bind(llave.id, sesionHash).run();
  await env.DB.prepare("INSERT INTO permisos_gasto (token_hash, llave_id, usuario_id, sesion_hash, creado, firmado_en) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(await huella(token), llave.id, llave.usuario_id, sesionHash, momento, momento).run();
  return token;
}

// ---------- Crear la llave en este dispositivo ----------
export async function opcionesRegistro(env, webauthn, usuario) {
  await asegurarEsquema(env.DB);
  const opciones = await webauthn.opcionesRegistro({ usuario, llaves: await llavesDe(env, usuario.id) });
  await guardarReto(env, usuario.id, "registro", opciones.challenge);
  return opciones;
}

/** Devuelve { llave, estado, token? } o { error }. Con token, el dispositivo ya puede gastar. */
export async function registrarLlave(env, webauthn, { usuario, sesionHash, respuesta, agente = "" }) {
  await asegurarEsquema(env.DB);
  const reto = await tomarReto(env, usuario.id, "registro", respuesta);
  if (!reto) return { error: "La confirmación tardó demasiado o ya se usó. Vuelve a intentarlo." };
  let nueva;
  try { nueva = await webauthn.comprobarRegistro({ respuesta, reto }); } catch { nueva = null; }
  if (!nueva) return { error: "No se pudo comprobar la llave de este dispositivo." };
  const hayLlaveDeAdmin = Boolean(await env.DB.prepare(
    "SELECT 1 FROM llaves l JOIN usuarios u ON u.id = l.usuario_id WHERE u.rol = 'admin' AND l.estado = 'activa' LIMIT 1",
  ).first());
  const activa = activaAlCrear({ rol: usuario.rol, hayLlaveDeAdmin, libre: adminLibre(env) });
  const momento = ahora();
  const nombre = nombreDeEquipo(agente);
  await env.DB.prepare(
    "INSERT INTO llaves (id, usuario_id, clave_publica, contador, transportes, nombre, estado, creada, aprobada_por, aprobada_en, vence) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).bind(nueva.id, usuario.id, nueva.clavePublica, nueva.contador, nueva.transportes, nombre, activa ? "activa" : "pendiente", momento,
    activa ? usuario.id : null, activa ? momento : null, activa ? momento + PERMISO_SEGUNDOS : 0).run();
  await auditar(env, usuario.id, activa ? "llave-creada-activa" : "llave-creada", nombre);
  const llave = await env.DB.prepare("SELECT * FROM llaves WHERE id = ?").bind(nueva.id).first();
  if (!activa) return { llave, estado: "pendiente" };
  return { llave, estado: "activa", token: await abrirPermiso(env, llave, sesionHash) };
}

// ---------- Firmar con la huella ----------
export async function opcionesFirma(env, webauthn, usuario, llaveId = "") {
  await asegurarEsquema(env.DB);
  const llaves = (await llavesDe(env, usuario.id)).filter((llave) => !llaveId || llave.id === llaveId);
  if (!llaves.length) return { error: "llave-falta" };
  const opciones = await webauthn.opcionesFirma({ llaves });
  await guardarReto(env, usuario.id, "firma", opciones.challenge);
  return { opciones };
}

/** Firma con la huella: renueva el permiso si venció y deja una firma fresca. { token, llave } o { codigo } / { error }. */
export async function firmar(env, webauthn, { usuario, sesionHash, respuesta }) {
  await asegurarEsquema(env.DB);
  const reto = await tomarReto(env, usuario.id, "firma", respuesta);
  if (!reto) return { error: "La confirmación tardó demasiado o ya se usó. Vuelve a intentarlo." };
  const llave = await env.DB.prepare("SELECT * FROM llaves WHERE id = ? AND usuario_id = ?").bind(String(respuesta?.id || ""), usuario.id).first();
  if (!llave || llave.estado === "quitada") return { codigo: "llave-quitada" };
  let firma;
  try { firma = await webauthn.comprobarFirma({ respuesta, reto, llave }); } catch { firma = null; }
  if (!firma) return { error: "No se pudo comprobar tu huella con la llave de este dispositivo." };
  const momento = ahora();
  await env.DB.prepare("UPDATE llaves SET contador = ?, ultimo_uso = ? WHERE id = ?").bind(firma.contador, momento, llave.id).run();
  if (activaAlFirmar({ rol: usuario.rol, estado: llave.estado, libre: adminLibre(env) })) {
    await env.DB.prepare("UPDATE llaves SET estado = 'activa', aprobada_por = ?, aprobada_en = ?, vence = ? WHERE id = ? AND estado = 'pendiente'")
      .bind(usuario.id, momento, momento + PERMISO_SEGUNDOS, llave.id).run();
    await auditar(env, usuario.id, "llave-recuperada", llave.nombre);
  } else if (llave.estado === "pendiente") {
    return { codigo: "llave-pendiente" };
  } else if (llave.vence <= momento) {
    await env.DB.prepare("UPDATE llaves SET vence = ? WHERE id = ?").bind(momento + PERMISO_SEGUNDOS, llave.id).run();
    await auditar(env, usuario.id, "llave-renovada-huella", llave.nombre);
  }
  const token = await abrirPermiso(env, llave, sesionHash);
  return { llave: await env.DB.prepare("SELECT * FROM llaves WHERE id = ?").bind(llave.id).first(), token };
}

// ---------- Permiso vigente ----------
/** { permiso, llave } si este dispositivo puede gastar con esta sesión; si no, { codigo }. */
export async function leerPermiso(request, env, sesion) {
  const token = tokenDeCookie(request);
  if (!token || !sesion?.hash) return { codigo: "llave-falta" };
  await asegurarEsquema(env.DB);
  const fila = await env.DB.prepare(
    `SELECT p.token_hash, p.sesion_hash, p.firmado_en, l.* FROM permisos_gasto p JOIN llaves l ON l.id = p.llave_id
     WHERE p.token_hash = ?`,
  ).bind(await huella(token)).first();
  if (!fila || fila.sesion_hash !== sesion.hash || fila.usuario_id !== sesion.usuario.id) return { codigo: "llave-falta" };
  const { token_hash, sesion_hash, firmado_en, ...llave } = fila;
  const estado = estadoDeLlave(llave, ahora());
  if (estado !== "activa") return { codigo: "llave-" + estado, llave };
  return { permiso: { token_hash, firmado_en }, llave };
}

// Gasta la firma fresca (cada gasto grande o acción de seguridad pide su propia huella).
async function usarFirma(env, permiso) {
  const resultado = await env.DB.prepare("UPDATE permisos_gasto SET firmado_en = 0 WHERE token_hash = ? AND firmado_en = ?").bind(permiso.token_hash, permiso.firmado_en).run();
  return resultado.meta.changes === 1;
}

/** "" si puede gastar `costo`; si no, el código del motivo. Un gasto grande pide una huella de hace menos de 10 minutos
 *  en este dispositivo; la misma huella sirve para todos los gastos grandes de esos 10 minutos. */
export async function autorizarGasto(request, env, sesion, costo) {
  const leido = await leerPermiso(request, env, sesion);
  if (!leido.permiso) return leido.codigo;
  if (esGastoGrande(costo)) {
    if (!firmaFresca(leido.permiso.firmado_en, ahora(), FIRMA_GASTO)) return "firma";
    await auditar(env, sesion.usuario.id, "gasto-grande", "US$ " + Number(costo).toFixed(2) + " · " + leido.llave.nombre);
  }
  await env.DB.prepare("UPDATE llaves SET ultimo_uso = ? WHERE id = ?").bind(ahora(), leido.llave.id).run();
  return "";
}

/** Para el candado de arriba: estado del permiso de este dispositivo. */
export async function miPermiso(request, env, sesion) {
  const leido = await leerPermiso(request, env, sesion);
  if (leido.permiso) return { estado: "activa", vence: leido.llave.vence, nombre: leido.llave.nombre };
  return { estado: leido.codigo.replace("llave-", ""), vence: leido.llave?.vence || null, nombre: leido.llave?.nombre || "" };
}

// ---------- Administración ----------
export async function listarLlaves(env) {
  await asegurarEsquema(env.DB);
  const { results } = await env.DB.prepare(
    `SELECT l.id, l.nombre, l.estado, l.creada, l.aprobada_en, l.vence, l.ultimo_uso, u.id AS usuario_id, u.email, u.nombre AS persona, u.rol,
            a.email AS aprobada_por
     FROM llaves l JOIN usuarios u ON u.id = l.usuario_id LEFT JOIN usuarios a ON a.id = l.aprobada_por
     ORDER BY CASE l.estado WHEN 'pendiente' THEN 0 WHEN 'activa' THEN 1 ELSE 2 END, u.email, l.creada DESC LIMIT 500`,
  ).all();
  const momento = ahora();
  return results.map((fila) => ({ ...fila, estado: estadoDeLlave(fila, momento) }));
}

export async function listarAuditoria(env, limite = 200) {
  await asegurarEsquema(env.DB);
  const { results } = await env.DB.prepare(
    "SELECT a.en, a.accion, a.detalle, u.email FROM auditoria a LEFT JOIN usuarios u ON u.id = a.usuario_id ORDER BY a.en DESC, a.id DESC LIMIT ?",
  ).bind(limite).all();
  return results;
}

/** La administración necesita su propio dispositivo activo y una huella fresca para cada cambio. */
export async function firmaDeAdmin(request, env, sesion) {
  const leido = await leerPermiso(request, env, sesion);
  if (!leido.permiso) return { codigo: leido.codigo };
  if (!firmaFresca(leido.permiso.firmado_en, ahora()) || !(await usarFirma(env, leido.permiso))) return { codigo: "firma-admin" };
  return { llave: leido.llave };
}

const quitarPermisos = (env, condicion, ...valores) => env.DB.prepare("DELETE FROM permisos_gasto WHERE llave_id IN (SELECT id FROM llaves WHERE " + condicion + ")").bind(...valores).run();

/** accion: aprobar · renovar · quitar · quitar-todas · bloquear-todo. Devuelve { ok, cambiadas } o { error }. */
export async function accionDeAdmin(env, admin, llaveAdmin, { accion, llave_id = "", usuario_id = "" }) {
  const momento = ahora();
  const llave = llave_id ? await env.DB.prepare("SELECT l.*, u.email FROM llaves l JOIN usuarios u ON u.id = l.usuario_id WHERE l.id = ?").bind(String(llave_id)).first() : null;
  const detalle = llave ? llave.email + " · " + llave.nombre : "";
  if (accion === "aprobar" || accion === "renovar") {
    if (!llave || llave.estado === "quitada") return { error: "Esa llave ya no existe." };
    if (accion === "aprobar" && llave.estado !== "pendiente") return { error: "Esa llave ya estaba aprobada." };
    await env.DB.prepare("UPDATE llaves SET estado = 'activa', aprobada_por = ?, aprobada_en = ?, vence = ? WHERE id = ?")
      .bind(admin.id, momento, momento + PERMISO_SEGUNDOS, llave.id).run();
    await auditar(env, admin.id, accion === "aprobar" ? "llave-aprobada" : "llave-renovada", detalle);
    return { ok: true, cambiadas: 1 };
  }
  if (accion === "quitar") {
    if (!llave || llave.estado === "quitada") return { error: "Esa llave ya no existe." };
    await quitarPermisos(env, "id = ?", llave.id);
    await env.DB.prepare("UPDATE llaves SET estado = 'quitada', vence = 0 WHERE id = ?").bind(llave.id).run();
    await auditar(env, admin.id, "llave-quitada", detalle);
    return { ok: true, cambiadas: 1 };
  }
  if (accion === "quitar-todas") {
    const persona = await env.DB.prepare("SELECT email FROM usuarios WHERE id = ?").bind(String(usuario_id)).first();
    if (!persona) return { error: "No existe esa cuenta." };
    await quitarPermisos(env, "usuario_id = ? AND estado != 'quitada'", String(usuario_id));
    const resultado = await env.DB.prepare("UPDATE llaves SET estado = 'quitada', vence = 0 WHERE usuario_id = ? AND estado != 'quitada'").bind(String(usuario_id)).run();
    await auditar(env, admin.id, "llaves-quitadas", persona.email + " · " + resultado.meta.changes);
    return { ok: true, cambiadas: resultado.meta.changes };
  }
  if (accion === "bloquear-todo") {
    // Quedan solo la llave del dispositivo desde el que se toca el botón.
    await quitarPermisos(env, "id != ? AND estado != 'quitada'", llaveAdmin.id);
    const resultado = await env.DB.prepare("UPDATE llaves SET estado = 'quitada', vence = 0 WHERE id != ? AND estado != 'quitada'").bind(llaveAdmin.id).run();
    await auditar(env, admin.id, "gasto-bloqueado", "Quedó solo " + llaveAdmin.nombre + " · " + resultado.meta.changes + " quitadas");
    return { ok: true, cambiadas: resultado.meta.changes };
  }
  return { error: "Acción no válida." };
}
