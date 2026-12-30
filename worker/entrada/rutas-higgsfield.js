// Higgsfield con el plan de quien administra. Rutas:
//   /api/higgsfield/cliente.json   documento público con el que Higgsfield reconoce a la app
//   /api/higgsfield/vuelta         regreso del navegador después de entrar en Higgsfield
//   /api/admin/higgsfield          estado, conectar, créditos, revisar modelos y desconectar (solo administración)
import { tokenAleatorio } from "../casos/cuentas.js";
import { accesoVigente, borrarConexion, estadoDeConexion, guardarConexion } from "../casos/higgsfield.js";
import { firmaDeAdmin } from "../casos/llaves.js";
import { EMISOR, RUTA_CLIENTE, RUTA_VUELTA, consultasDeModelos, contenidoDe, documentoDeCliente, leerSaldo, resumirHerramientas, resumirModelos, urlDeEntrada, vueltaDe } from "../dominio/higgsfield.js";
import { json } from "../comun/respuestas.js";
import { cifrar, descifrar } from "../proveedores/cifrado.js";
import { retoPkce } from "../proveedores/google.js";
import { abrirMcp, higgsfieldSimulado, mcpSimulado, oauthHiggsfield, oauthSimulado } from "../proveedores/higgsfield.js";
import { errorDeLlave } from "./rutas-llaves.js";

const cookieIntento = (valor, maxAge) => "cp_higgsfield=" + valor + "; Path=" + RUTA_VUELTA + "; Max-Age=" + maxAge + "; HttpOnly; Secure; SameSite=Lax";
const MOTIVOS = {
  "sin-conexion": "Higgsfield no está conectado.",
  ajena: "Higgsfield lo conectó otra persona. Solo esa persona puede usarlo.",
  vencida: "Higgsfield ya no acepta la conexión. Vuelve a conectarlo.",
  "sin-respuesta": "Higgsfield no respondió. Intenta otra vez.",
};
const error = (message, status, code = "") => json({ error: { message, code } }, status);

/** Higgsfield lee este documento desde afuera: es público y no lleva ningún dato de nadie. */
export const clienteDeHiggsfield = (request, url) => url.pathname === RUTA_CLIENTE && request.method === "GET"
  ? new Response(JSON.stringify(documentoDeCliente(url.origin)), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=300" } })
  : null;

export const esVueltaDeHiggsfield = (request, url) => url.pathname === RUTA_VUELTA && request.method === "GET";

/** @param {{ usuario: object, renovar: string } | null} sesion */
export async function vueltaDeHiggsfield(request, env, url, sesion) {
  const volver = (motivo) => {
    const response = new Response(null, { status: 302, headers: { Location: url.origin + "/?higgsfield=" + motivo, "Cache-Control": "no-store" } });
    response.headers.append("Set-Cookie", cookieIntento("", 0));
    return response;
  };
  if (sesion?.usuario?.rol !== "admin") return volver("sin-permiso");
  const intento = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)cp_higgsfield=([A-Za-z0-9_-]{20,100})\.([A-Za-z0-9_-]{43,128})/);
  const datos = url.searchParams;
  if (!intento || datos.get("state") !== intento[1]) return volver("fallo");
  if (datos.get("error")) return volver(datos.get("error") === "access_denied" ? "cancelado" : "fallo");
  // El servidor de acceso dice quién es (iss): otro emisor no se acepta.
  if (!datos.get("code") || (datos.get("iss") && datos.get("iss") !== EMISOR)) return volver("fallo");
  if (!env.TOKEN_KEY) return volver("fallo");
  const oauth = higgsfieldSimulado(env) ? oauthSimulado : oauthHiggsfield;
  const tokens = await oauth.canjear({ origen: url.origin, code: datos.get("code"), verifier: intento[2] });
  if (!tokens.ok) return volver("fallo");
  if (!(await guardarConexion(env, sesion.usuario, tokens, { cifrar }))) {
    if (tokens.renovar) await oauth.revocar({ origen: url.origin, renovar: tokens.renovar });
    return volver("ajena");
  }
  return volver("conectado");
}

/** @param {{ usuario: object, renovar: string, hash: string }} sesion  (ya comprobado: administración) */
export async function handleHiggsfield(request, env, url, sesion) {
  const { usuario } = sesion;
  const responder = (datos, ...cookies) => {
    const response = json(datos);
    for (const cookie of [sesion.renovar, ...cookies]) if (cookie) response.headers.append("Set-Cookie", cookie);
    return response;
  };
  const estado = async (extra = {}) => ({ ...extra, higgsfield: await estadoDeConexion(env, usuario), cifrado: Boolean(env.TOKEN_KEY) });
  if (request.method === "GET") return responder(await estado());
  if (request.method !== "POST") return error("Método no permitido.", 405);
  const accion = String((await request.json().catch(() => null))?.accion || "");
  const simulado = higgsfieldSimulado(env);
  const oauth = simulado ? oauthSimulado : oauthHiggsfield;

  if (accion === "conectar" || accion === "desconectar") {
    if (accion === "conectar" && !env.TOKEN_KEY) return error("Falta el secreto TOKEN_KEY en Cloudflare: sin él la conexión no se puede guardar cifrada.", 412);
    if (accion === "conectar") {
      const actual = await estadoDeConexion(env, usuario);
      if (actual.conectado && !actual.mia) return error(MOTIVOS.ajena, 409);
    }
    const firma = await firmaDeAdmin(request, env, sesion);
    if (firma.codigo) return errorDeLlave(firma.codigo);
    if (accion === "desconectar") {
      const renovar = await borrarConexion(env, usuario, { descifrar });
      if (renovar) await oauth.revocar({ origen: url.origin, renovar });
      return responder(await estado({ mensaje: "Higgsfield quedó desconectado." }));
    }
    const state = tokenAleatorio(24), verifier = tokenAleatorio(48);
    const destino = simulado ? vueltaDe(url.origin) + "?code=simulado&state=" + state : urlDeEntrada({ origen: url.origin, state, challenge: await retoPkce(verifier) });
    return responder({ ir: destino }, cookieIntento(state + "." + verifier, 900));
  }

  if (accion !== "creditos" && accion !== "revisar") return error("Acción no válida.", 400);
  // Solo lectura: no gasta créditos y no pide huella.
  const abrir = async (forzar) => {
    const { acceso, motivo } = await accesoVigente(env, usuario, { oauth, origen: url.origin, cifrar, descifrar, forzar });
    if (motivo) throw Object.assign(new Error(MOTIVOS[motivo]), { motivo });
    return simulado ? mcpSimulado() : abrirMcp(acceso);
  };
  try {
    let mcp;
    try {
      mcp = await abrir(false);
    } catch (e) {
      if (e.code !== "sin-acceso") throw e;
      mcp = await abrir(true);
    }
    if (accion === "creditos") return responder(await estado({ saldo: leerSaldo(await mcp.llamar("balance")) }));
    return responder(await estado({ informe: await revisar(mcp) }));
  } catch (e) {
    return error(e.message || MOTIVOS["sin-respuesta"], e.motivo && e.motivo !== "sin-respuesta" ? 409 : 502, e.motivo || e.code || "");
  }
}

/** Informe de modelos y herramientas, sin datos de la cuenta. No llama a nada que genere. */
async function revisar(mcp) {
  const herramientas = await mcp.herramientas();
  const explorar = herramientas.find((h) => h?.name === "models_explore");
  const consultas = [];
  for (const { tipo, args } of consultasDeModelos(explorar)) {
    try {
      const { datos, texto } = contenidoDe(await mcp.llamar("models_explore", args));
      consultas.push({ tipo, pedido: args, modelos: resumirModelos(datos), respuesta: datos || texto.slice(0, 200000) });
    } catch (e) {
      consultas.push({ tipo, pedido: args, modelos: [], fallo: e.message });
    }
  }
  return { fecha: new Date().toISOString(), herramientas: resumirHerramientas(herramientas), consultas };
}
