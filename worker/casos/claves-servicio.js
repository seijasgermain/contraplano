// Claves de los servicios de IA guardadas desde la app: leerlas para cada llamada (reemplazan a las de Cloudflare),
// registrarlas, borrarlas y anotar su estado. El cifrado y la prueba llegan desde las rutas (proveedores).
import { asegurarEsquema } from "../datos/esquema.js";
import { SERVICIOS, final4, vistaDeClave } from "../dominio/claves-servicio.js";
import { auditar } from "./llaves.js";

const ahora = () => Math.floor(Date.now() / 1000);

async function filas(env) {
  await asegurarEsquema(env.DB);
  const { results } = await env.DB.prepare(
    "SELECT c.*, u.email AS cambiada_por_email FROM claves_servicio c LEFT JOIN usuarios u ON u.id = c.cambiada_por",
  ).all();
  return new Map(results.map((fila) => [fila.servicio, fila]));
}

/**
 * El mismo env, pero con las claves de la app en lugar de las de Cloudflare (y vacías las borradas).
 * Así el resto del Worker sigue leyendo env.GEMINI_API_KEY como siempre.
 */
export async function conClavesGuardadas(env, descifrar) {
  if (!env.DB) return env;
  const guardadas = await filas(env).catch(() => new Map());
  if (!guardadas.size) return env;
  const cambios = {};
  for (const [servicio, fila] of guardadas) {
    const variable = SERVICIOS[servicio]?.variable;
    if (!variable) continue;
    if (fila.apagada) cambios[variable] = "";
    else if (fila.cifrada) cambios[variable] = (await descifrar(env, fila.cifrada)) || "";
  }
  return new Proxy(env, { get: (destino, nombre) => (Object.hasOwn(cambios, nombre) ? cambios[nombre] : destino[nombre]) });
}

export async function listarClaves(env) {
  const guardadas = await filas(env);
  return Object.keys(SERVICIOS).map((servicio) => vistaDeClave(servicio, guardadas.get(servicio), env[SERVICIOS[servicio].variable]));
}

export async function guardarClave(env, admin, { servicio, cifrada, clave, estado }) {
  await asegurarEsquema(env.DB);
  const momento = ahora();
  await env.DB.prepare(
    `INSERT INTO claves_servicio (servicio, cifrada, final4, estado, apagada, cambiada_en, cambiada_por, revisada_en) VALUES (?, ?, ?, ?, 0, ?, ?, ?)
     ON CONFLICT(servicio) DO UPDATE SET cifrada = excluded.cifrada, final4 = excluded.final4, estado = excluded.estado, apagada = 0,
       cambiada_en = excluded.cambiada_en, cambiada_por = excluded.cambiada_por, revisada_en = excluded.revisada_en`,
  ).bind(servicio, cifrada, final4(clave), estado, momento, admin.id, momento).run();
  await auditar(env, admin.id, "clave-guardada", SERVICIOS[servicio].nombre + " " + final4(clave));
}

/** Borra la clave de la app y apaga el servicio (aunque haya otra en Cloudflare). */
export async function borrarClave(env, admin, servicio) {
  await asegurarEsquema(env.DB);
  const momento = ahora();
  await env.DB.prepare(
    `INSERT INTO claves_servicio (servicio, cifrada, final4, estado, apagada, cambiada_en, cambiada_por) VALUES (?, '', '', 'sin-clave', 1, ?, ?)
     ON CONFLICT(servicio) DO UPDATE SET cifrada = '', final4 = '', estado = 'sin-clave', apagada = 1, cambiada_en = excluded.cambiada_en, cambiada_por = excluded.cambiada_por`,
  ).bind(servicio, momento, admin.id).run();
  await auditar(env, admin.id, "clave-borrada", SERVICIOS[servicio].nombre);
}

/** Vuelve a usar la clave guardada en Cloudflare (borra la de la app). */
export async function usarCloudflare(env, admin, servicio) {
  await asegurarEsquema(env.DB);
  await env.DB.prepare("DELETE FROM claves_servicio WHERE servicio = ?").bind(servicio).run();
  await auditar(env, admin.id, "clave-cloudflare", SERVICIOS[servicio].nombre);
}

/** Anota el resultado de una revisión. Para una clave de Cloudflare crea la fila solo con el estado. */
export async function anotarEstado(env, servicio, estado) {
  await asegurarEsquema(env.DB);
  await env.DB.prepare(
    `INSERT INTO claves_servicio (servicio, estado, revisada_en) VALUES (?, ?, ?)
     ON CONFLICT(servicio) DO UPDATE SET estado = excluded.estado, revisada_en = excluded.revisada_en`,
  ).bind(servicio, estado, ahora()).run();
}
