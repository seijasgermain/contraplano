// La conexión con Higgsfield de quien administra: se guarda cifrada en la base de datos y nunca llega al navegador.
// Es personal: solo la persona que la conectó puede usarla (los términos de Higgsfield no dejan compartir la cuenta).
// El cifrado y el acceso a Higgsfield llegan desde las rutas (proveedores).
import { asegurarEsquema } from "../datos/esquema.js";
import { auditar } from "./llaves.js";

const SERVICIO = "higgsfield"; // Fila propia en claves_servicio; no es una clave de API (no está en SERVICIOS).
const ahora = () => Math.floor(Date.now() / 1000);

async function leerFila(env) {
  await asegurarEsquema(env.DB);
  const fila = await env.DB.prepare(
    "SELECT c.cifrada, c.estado, c.cambiada_en, c.cambiada_por, u.email FROM claves_servicio c LEFT JOIN usuarios u ON u.id = c.cambiada_por WHERE c.servicio = ?",
  ).bind(SERVICIO).first();
  return fila?.cifrada ? fila : null;
}

const empaquetar = (cifrar, env, t) => cifrar(env, JSON.stringify({ acceso: t.acceso, renovar: t.renovar, vence: ahora() + t.dura }));

export async function estadoDeConexion(env, usuario) {
  const fila = await leerFila(env);
  if (!fila) return { conectado: false, mia: false, por: "", desde: null, vencida: false };
  return { conectado: true, mia: fila.cambiada_por === usuario.id, por: fila.email || "", desde: fila.cambiada_en, vencida: fila.estado === "rechazada" };
}

/** Guarda la conexión. No reemplaza la de otra persona: devuelve false. */
export async function guardarConexion(env, usuario, tokens, { cifrar }) {
  await asegurarEsquema(env.DB);
  const momento = ahora();
  const resultado = await env.DB.prepare(
    `INSERT INTO claves_servicio (servicio, cifrada, final4, estado, apagada, cambiada_en, cambiada_por, revisada_en) VALUES (?, ?, '', 'funciona', 0, ?, ?, ?)
     ON CONFLICT(servicio) DO UPDATE SET cifrada = excluded.cifrada, estado = 'funciona', cambiada_en = excluded.cambiada_en,
       cambiada_por = excluded.cambiada_por, revisada_en = excluded.revisada_en
     WHERE claves_servicio.cambiada_por = excluded.cambiada_por OR claves_servicio.cifrada = ''`,
  ).bind(SERVICIO, await empaquetar(cifrar, env, tokens), momento, usuario.id, momento).run();
  if (resultado.meta.changes !== 1) return false;
  await auditar(env, usuario.id, "higgsfield-conectado");
  return true;
}

async function abrir(env, fila, descifrar) {
  try { return JSON.parse(await descifrar(env, fila.cifrada)); } catch { return null; }
}

/**
 * Acceso vigente, renovado si hace falta. { acceso } o { motivo: "sin-conexion" | "ajena" | "vencida" | "sin-respuesta" }.
 * Dos pedidos a la vez pueden renovar el mismo permiso: gana el primero y el otro usa lo que quedó guardado.
 */
export async function accesoVigente(env, usuario, { oauth, origen, cifrar, descifrar, forzar = false }) {
  for (let intento = 0; intento < 2; intento++) {
    const fila = await leerFila(env);
    if (!fila) return { motivo: "sin-conexion" };
    if (fila.cambiada_por !== usuario.id) return { motivo: "ajena" };
    const guardado = await abrir(env, fila, descifrar);
    if (!guardado) return { motivo: "vencida" };
    if (fila.estado !== "rechazada" && guardado.vence > ahora() + 60 && (!forzar || intento > 0)) return { acceso: guardado.acceso };
    if (!guardado.renovar) return { motivo: "vencida" };
    const nuevo = await oauth.renovar({ origen, renovar: guardado.renovar });
    const cambiar = (cifrada, estado) => env.DB.prepare("UPDATE claves_servicio SET cifrada = ?, estado = ?, revisada_en = ? WHERE servicio = ? AND cifrada = ?")
      .bind(cifrada, estado, ahora(), SERVICIO, fila.cifrada).run();
    if (nuevo.ok) {
      const resultado = await cambiar(await empaquetar(cifrar, env, { ...nuevo, renovar: nuevo.renovar || guardado.renovar }), "funciona");
      if (resultado.meta.changes === 1) return { acceso: nuevo.acceso };
      continue;
    }
    if (!nuevo.rechazado) return { motivo: "sin-respuesta" };
    const resultado = await cambiar(fila.cifrada, "rechazada");
    if (resultado.meta.changes === 1) return { motivo: "vencida" };
  }
  return { motivo: "sin-respuesta" };
}

/** Borra la conexión y devuelve su permiso para revocarlo en Higgsfield. */
export async function borrarConexion(env, usuario, { descifrar }) {
  const fila = await leerFila(env);
  if (!fila) return "";
  const guardado = await abrir(env, fila, descifrar);
  await env.DB.prepare("DELETE FROM claves_servicio WHERE servicio = ?").bind(SERVICIO).run();
  await auditar(env, usuario.id, "higgsfield-desconectado");
  return guardado?.renovar || "";
}
