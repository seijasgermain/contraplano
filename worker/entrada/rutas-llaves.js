// Rutas de la llave del dispositivo (/api/auth/llave/*) y de su control en Administración (/api/admin/llaves, /api/admin/seguridad).
import {
  MENSAJES, accionDeAdmin, cookieGasto, firmaDeAdmin, firmar, listarAuditoria, listarLlaves, miPermiso, opcionesFirma, opcionesRegistro, registrarLlave,
} from "../casos/llaves.js";
import { publicoLlave } from "../dominio/llaves.js";
import { json } from "../comun/respuestas.js";
import { crearWebAuthn } from "../proveedores/webauthn.js";

export const rutaDeLlaves = (ruta) => ruta.startsWith("/api/auth/llave/") || ruta === "/api/admin/llaves" || ruta === "/api/admin/seguridad";

async function cuerpo(request) {
  try {
    const datos = await request.json();
    return datos && typeof datos === "object" && !Array.isArray(datos) ? datos : {};
  } catch {
    return {};
  }
}

export const errorDeLlave = (codigo) => json({ error: { message: MENSAJES[codigo] || MENSAJES["llave-falta"], code: codigo } }, 403);

const conCookies = (response, ...cookies) => {
  for (const cookie of cookies) if (cookie) response.headers.append("Set-Cookie", cookie);
  return response;
};

/** @param {{ usuario: object, renovar: string, hash: string } | null} sesion */
export async function handleLlaves(request, env, url, sesion) {
  if (!sesion) return json({ error: { message: "Tu sesión terminó. Vuelve a entrar.", code: "sin-sesion" } }, 401);
  const ruta = url.pathname;
  const metodo = request.method;
  const { usuario } = sesion;
  const webauthn = crearWebAuthn(url);
  const responder = (response, ...cookies) => conCookies(response, sesion.renovar, ...cookies);

  if (ruta === "/api/auth/llave/estado" && metodo === "GET") return responder(json(await miPermiso(request, env, sesion)));

  if (ruta === "/api/auth/llave/registro-opciones" && metodo === "POST") return responder(json(await opcionesRegistro(env, webauthn, usuario)));

  if (ruta === "/api/auth/llave/registro" && metodo === "POST") {
    const datos = await cuerpo(request);
    const resultado = await registrarLlave(env, webauthn, { usuario, sesionHash: sesion.hash, respuesta: datos.respuesta, agente: request.headers.get("User-Agent") || "" });
    if (resultado.error) return json({ error: { message: resultado.error } }, 400);
    return responder(json({ estado: resultado.estado, llave: publicoLlave(resultado.llave), mensaje: resultado.estado === "pendiente" ? MENSAJES["llave-pendiente"] : "" }),
      resultado.token ? cookieGasto(resultado.token) : "");
  }

  if (ruta === "/api/auth/llave/firma-opciones" && metodo === "POST") {
    const datos = await cuerpo(request);
    const resultado = await opcionesFirma(env, webauthn, usuario, String(datos.llave_id || ""));
    if (resultado.error) return errorDeLlave(resultado.error);
    return responder(json(resultado.opciones));
  }

  if (ruta === "/api/auth/llave/firma" && metodo === "POST") {
    const datos = await cuerpo(request);
    const resultado = await firmar(env, webauthn, { usuario, sesionHash: sesion.hash, respuesta: datos.respuesta });
    if (resultado.error) return json({ error: { message: resultado.error } }, 400);
    if (resultado.codigo) return errorDeLlave(resultado.codigo);
    return responder(json({ estado: "activa", llave: publicoLlave(resultado.llave) }), cookieGasto(resultado.token));
  }

  // ---------- Administración ----------
  if (usuario.rol !== "admin") return json({ error: { message: "Solo quien administra Contraplano puede hacer esto." } }, 403);

  if (ruta === "/api/admin/llaves" && metodo === "GET") return responder(json({ llaves: await listarLlaves(env) }));
  if (ruta === "/api/admin/seguridad" && metodo === "GET") return responder(json({ eventos: await listarAuditoria(env) }));

  if (ruta === "/api/admin/llaves" && metodo === "POST") {
    const firma = await firmaDeAdmin(request, env, sesion);
    if (firma.codigo) return errorDeLlave(firma.codigo);
    const resultado = await accionDeAdmin(env, usuario, firma.llave, await cuerpo(request));
    if (resultado.error) return json({ error: { message: resultado.error } }, 400);
    return responder(json({ ...resultado, llaves: await listarLlaves(env) }));
  }

  return json({ error: { message: "Ruta no permitida." } }, 404);
}
