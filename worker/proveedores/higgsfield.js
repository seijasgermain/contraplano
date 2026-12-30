// Higgsfield hacia afuera: cambia y renueva el acceso (OAuth con PKCE, sin secreto) y habla con su servidor MCP.
// Con HIGGSFIELD_SIMULADO=si responde con ejemplos (pruebas automáticas).
import { MCP_URL, REVOCAR_URL, SOLO_LECTURA, TOKEN_URL, idDeCliente, vueltaDe } from "../dominio/higgsfield.js";

export const higgsfieldSimulado = (env) => String(env.HIGGSFIELD_SIMULADO || "").toLowerCase() === "si";

/** @returns {Promise<{ ok: boolean, rechazado?: boolean, acceso?: string, renovar?: string, dura?: number }>} */
async function pedirToken(parametros) {
  try {
    const response = await fetch(TOKEN_URL, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({ ...parametros, resource: MCP_URL }), signal: AbortSignal.timeout(20000),
    });
    const datos = await response.json().catch(() => ({}));
    if (!response.ok || typeof datos.access_token !== "string") return { ok: false, rechazado: datos.error === "invalid_grant" };
    return { ok: true, acceso: datos.access_token, renovar: typeof datos.refresh_token === "string" ? datos.refresh_token : "", dura: Number(datos.expires_in) || 3600 };
  } catch {
    return { ok: false, rechazado: false };
  }
}

export const oauthHiggsfield = {
  canjear: ({ origen, code, verifier }) => pedirToken({ grant_type: "authorization_code", client_id: idDeCliente(origen), redirect_uri: vueltaDe(origen), code, code_verifier: verifier }),
  renovar: ({ origen, renovar }) => pedirToken({ grant_type: "refresh_token", client_id: idDeCliente(origen), refresh_token: renovar }),
  async revocar({ origen, renovar }) {
    await fetch(REVOCAR_URL, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: idDeCliente(origen), token: renovar, token_type_hint: "refresh_token" }), signal: AbortSignal.timeout(10000),
    }).catch(() => {});
  },
};

const fallo = (mensaje, code = "") => Object.assign(new Error(mensaje), { code });

// La respuesta puede venir como JSON o como eventos (text/event-stream): se busca la del mismo id.
async function leerRpc(response, id) {
  if (!(response.headers.get("Content-Type") || "").includes("text/event-stream")) return response.json();
  const texto = (await response.text()).replace(/\r\n?/g, "\n");
  for (const evento of texto.split("\n\n")) {
    const datos = evento.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trimStart()).join("\n");
    try {
      const mensaje = JSON.parse(datos);
      if (mensaje?.id === id) return mensaje;
    } catch { /* Otro evento. */ }
  }
  return null;
}

/** Cliente MCP mínimo (HTTP). Solo deja llamar a las herramientas de lectura. */
export async function abrirMcp(acceso) {
  let sesion = "", version = "", numero = 0;
  async function enviar(mensaje) {
    let response;
    try {
      response = await fetch(MCP_URL, {
        method: "POST", signal: AbortSignal.timeout(30000), body: JSON.stringify({ jsonrpc: "2.0", ...mensaje }),
        headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: "Bearer " + acceso,
          ...(sesion ? { "Mcp-Session-Id": sesion } : {}), ...(version ? { "MCP-Protocol-Version": version } : {}) },
      });
    } catch {
      throw fallo("Higgsfield no respondió. Intenta otra vez.");
    }
    if (response.status === 401) throw fallo("Higgsfield pide entrar de nuevo.", "sin-acceso");
    if (!response.ok) throw fallo("Higgsfield respondió " + response.status + ". Intenta otra vez.");
    sesion = response.headers.get("Mcp-Session-Id") || sesion;
    return response;
  }
  async function pedir(method, params) {
    const id = ++numero;
    const datos = await leerRpc(await enviar({ id, method, params }), id).catch(() => null);
    if (!datos || datos.error || !datos.result) throw fallo("Higgsfield no completó la consulta" + (datos?.error?.message ? ": " + String(datos.error.message).slice(0, 160) : "") + ".");
    return datos.result;
  }
  const inicio = await pedir("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "Contraplano", version: "1.0.0" } });
  version = String(inicio.protocolVersion || "");
  await enviar({ method: "notifications/initialized" });
  return {
    async herramientas() {
      const todas = [];
      let cursor;
      for (let pagina = 0; pagina < 20; pagina++) {
        const resultado = await pedir("tools/list", cursor ? { cursor } : {});
        todas.push(...(Array.isArray(resultado.tools) ? resultado.tools : []));
        cursor = resultado.nextCursor;
        if (!cursor) break;
      }
      return todas;
    },
    async llamar(nombre, args = {}) {
      if (!SOLO_LECTURA.includes(nombre)) throw fallo("Esa acción de Higgsfield todavía no está permitida.");
      const resultado = await pedir("tools/call", { name: nombre, arguments: args });
      if (resultado.isError) throw fallo("Higgsfield no completó la consulta.");
      return resultado;
    },
  };
}

// ---------- Simulado (pruebas) ----------
const MODELOS = {
  video: [
    { id: "ejemplo_video", name: "Video de ejemplo", medias: [{ roles: ["start_image", "end_image"], max: 1 }, { roles: ["image"], max: 10 }], parameters: [{ name: "duration", min: 3, max: 30 }] },
    { id: "ejemplo_dialogo", name: "Diálogo de ejemplo", medias: [{ roles: ["image"] }, { roles: ["audio"] }], parameters: [{ name: "duration" }] },
  ],
  image: [{ id: "ejemplo_imagen", name: "Imagen de ejemplo", medias: [{ roles: ["image"], max: 14 }], parameters: [] }],
};
export const oauthSimulado = {
  canjear: async () => ({ ok: true, acceso: "acceso-simulado", renovar: "renovar-simulado", dura: 3600 }),
  renovar: async () => ({ ok: true, acceso: "acceso-simulado", renovar: "renovar-simulado", dura: 3600 }),
  revocar: async () => {},
};
export const mcpSimulado = async () => ({
  herramientas: async () => [
    { name: "balance", inputSchema: { type: "object", properties: {} } },
    { name: "models_explore", inputSchema: { type: "object", properties: { action: { enum: ["list", "get"] }, type: { enum: ["image", "video"] } } } },
    { name: "generate_video", inputSchema: { type: "object", properties: { params: { type: "object" } } } },
  ],
  llamar: async (nombre, args = {}) => ({ content: [], structuredContent: nombre === "balance" ? { credits: 1200, plan: "Simulado" } : { items: MODELOS[args.type] || [] } }),
});
