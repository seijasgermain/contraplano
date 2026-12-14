// Administración › Claves de servicios (/api/admin/claves): ver el estado, registrar, borrar y revisar las claves de IA.
// Registrar, borrar o volver a la de Cloudflare pide la huella de quien administra (como las llaves de gasto).
import { anotarEstado, borrarClave, conClavesGuardadas, guardarClave, listarClaves, usarCloudflare } from "../casos/claves-servicio.js";
import { firmaDeAdmin } from "../casos/llaves.js";
import { SERVICIOS, problemaDeClave } from "../dominio/claves-servicio.js";
import { json } from "../comun/respuestas.js";
import { cifrar, descifrar } from "../proveedores/cifrado.js";
import { probarClave } from "../proveedores/prueba-claves.js";
import { simulado } from "../proveedores/simulado.js";
import { errorDeLlave } from "./rutas-llaves.js";

const ESTADOS = { funciona: "funciona", "sin-saldo": "funciona, pero no tiene saldo", rechazada: "el servicio la rechazó (vencida o sin permisos)" };

async function cuerpo(request) {
  try {
    const datos = await request.json();
    return datos && typeof datos === "object" && !Array.isArray(datos) ? datos : {};
  } catch {
    return {};
  }
}

/** @param {{ usuario: object, renovar: string, hash: string }} sesion  (ya comprobado: administración) */
export async function handleClaves(request, env, url, sesion) {
  const responder = (response) => {
    if (sesion.renovar) response.headers.append("Set-Cookie", sesion.renovar);
    return response;
  };
  const lista = async (extra = {}) => responder(json({ ...extra, claves: await listarClaves(env), cifrado: Boolean(env.TOKEN_KEY) }));
  if (request.method === "GET") return lista();
  if (request.method !== "POST") return json({ error: { message: "Método no permitido." } }, 405);

  const datos = await cuerpo(request);
  const servicio = String(datos.servicio || "");
  if (datos.accion !== "revisar-todas" && !SERVICIOS[servicio]) return json({ error: { message: "Ese servicio no existe." } }, 400);
  const prueba = (clave) => probarClave(servicio, clave, { simulado: simulado(env) });

  // Revisar no cambia nada: no pide huella.
  if (datos.accion === "revisar" || datos.accion === "revisar-todas") {
    const vistas = await listarClaves(env);
    const enUso = await conClavesGuardadas(env, descifrar);
    const nuevas = {};
    for (const vista of vistas) {
      if (datos.accion === "revisar" && vista.servicio !== servicio) continue;
      if (vista.origen !== "app" && vista.origen !== "cloudflare") continue;
      const clave = enUso[SERVICIOS[vista.servicio].variable];
      const estado = clave ? await probarClave(vista.servicio, clave, { simulado: simulado(env) }) : "";
      if (estado) await anotarEstado(env, vista.servicio, estado);
      nuevas[vista.servicio] = estado || "no-se-pudo";
    }
    return lista({ revisadas: nuevas });
  }

  if (!["guardar", "borrar", "usar-cloudflare"].includes(datos.accion)) return json({ error: { message: "Acción no válida." } }, 400);
  if (datos.accion === "guardar") {
    // Antes de pedir la huella: que la clave sirva y que se pueda guardar cifrada.
    if (!env.TOKEN_KEY) return json({ error: { message: "Falta el secreto TOKEN_KEY en Cloudflare: sin él la clave no se puede guardar cifrada." } }, 412);
    const problema = problemaDeClave(datos.clave);
    if (problema) return json({ error: { message: problema } }, 400);
  }
  const firma = await firmaDeAdmin(request, env, sesion);
  if (firma.codigo) return errorDeLlave(firma.codigo);

  if (datos.accion === "guardar") {
    const clave = String(datos.clave).trim();
    const estado = await prueba(clave);
    if (!estado) return json({ error: { message: "No se pudo comprobar la clave con " + SERVICIOS[servicio].nombre + " (no respondió). No se guardó; intenta de nuevo." } }, 502);
    if (estado === "rechazada") return json({ error: { message: SERVICIOS[servicio].nombre + " rechazó esa clave. No se guardó." } }, 400);
    await guardarClave(env, sesion.usuario, { servicio, clave, estado, cifrada: await cifrar(env, clave) });
    return lista({ mensaje: "Guardada: la clave " + ESTADOS[estado] + ". Ya se usa." });
  }
  if (datos.accion === "borrar") {
    await borrarClave(env, sesion.usuario, servicio);
    return lista({ mensaje: SERVICIOS[servicio].nombre + " quedó apagado." + (env[SERVICIOS[servicio].variable] ? " También hay una clave en Cloudflare: la app no la usa, pero conviene borrarla allí." : "") });
  }
  await usarCloudflare(env, sesion.usuario, servicio);
  return lista({ mensaje: "Ahora se usa la clave guardada en Cloudflare." });
}
