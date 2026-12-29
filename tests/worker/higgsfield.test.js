// Higgsfield con el plan de quien administra: documento público, entrada con PKCE, permiso cifrado y personal,
// renovación, y la regla de esta fase: solo herramientas de lectura.
import { afterEach, describe, expect, it, vi } from "vitest";
import { crearAutenticador } from "./autenticador-falso.js";
import { ORIGIN, jsonResponse, mockUpstream } from "./helpers.js";
import { activar, call, crearAdmin, cuentasEnv, huella, invitada } from "./navegador.js";
import { MCP_URL, consultasDeModelos, leerSaldo, resumirModelos } from "../../worker/dominio/higgsfield.js";
import { abrirMcp } from "../../worker/proveedores/higgsfield.js";

afterEach(() => vi.unstubAllGlobals());

const TOKEN_KEY = "secreto-para-cifrar-claves-123";
const RUTA = "/api/admin/higgsfield";
const HERRAMIENTAS = [
  { name: "balance", inputSchema: { type: "object", properties: {} } },
  { name: "models_explore", inputSchema: { type: "object", properties: { action: { enum: ["recommend", "list", "get"] }, type: { enum: ["image", "video"] } } } },
  { name: "generate_video", inputSchema: { type: "object", properties: { params: {} } } },
  { name: "otra_cosa" },
];

// Higgsfield falso: acceso y MCP. `tokens` responde a cada pedido de acceso; `vale` dice si un acceso sirve.
function higgsfield({ tokens = () => jsonResponse({ access_token: "acceso-1", refresh_token: "renovar-1", expires_in: 3600 }), vale = () => true } = {}) {
  const usadas = [];
  const { calls } = mockUpstream((c) => {
    if (c.url.endsWith("/oauth/token")) return tokens(new URLSearchParams(c.body));
    if (c.url.endsWith("/oauth/token/revoke")) return jsonResponse({});
    if (c.url !== MCP_URL) return jsonResponse({}, 404);
    if (!vale(c.headers.get("Authorization"))) return jsonResponse({ error: "Unauthorized" }, 401);
    const { id, method, params } = JSON.parse(c.body);
    if (method === "initialize") return jsonResponse({ jsonrpc: "2.0", id, result: { protocolVersion: "2025-06-18" } }, 200, { "Mcp-Session-Id": "s1" });
    if (method === "notifications/initialized") return new Response(null, { status: 202 });
    if (method === "tools/list") return jsonResponse({ id, result: params.cursor ? { tools: HERRAMIENTAS.slice(2) } : { tools: HERRAMIENTAS.slice(0, 2), nextCursor: "2" } });
    usadas.push(params.name);
    const result = params.name === "balance" ? { content: [{ type: "text", text: JSON.stringify({ credits: 812.5, subscription_plan_type: "plus", email: "privado@example.com" }) }] }
      : { structuredContent: { items: params.arguments.type === "video" ? [{ id: "kling", name: "Kling", medias: [{ roles: ["start_image"] }] }] : [] } };
    return new Response("event: message\r\ndata: " + JSON.stringify({ jsonrpc: "2.0", id, result }) + "\r\n\r\n", { headers: { "Content-Type": "text/event-stream" } });
  });
  return { calls, usadas };
}

const pedir = (nav, accion) => nav.pedir(RUTA, { method: "POST", body: { accion } });
async function adminConLlave(env) {
  const admin = await crearAdmin(env);
  const llave = await crearAutenticador(ORIGIN);
  await activar(admin, llave);
  return { admin, llave };
}
async function conectar(admin) {
  const { ir } = await (await pedir(admin, "conectar")).json();
  const vuelta = await admin.pedir("/api/higgsfield/vuelta?code=c1&state=" + new URL(ir).searchParams.get("state"));
  return { ir: new URL(ir), destino: vuelta.headers.get("Location") };
}
const vencer = (env) => env.DB.prepare("UPDATE claves_servicio SET estado = 'rechazada' WHERE servicio = 'higgsfield'").run();

describe("reglas de Higgsfield", () => {
  it("lee los créditos y no los inventa", () => {
    expect(leerSaldo({ structuredContent: { workspace: { credits: "1200", plan: "Ultra" } } })).toEqual({ creditos: 1200, plan: "Ultra" });
    expect(leerSaldo({ content: [{ type: "text", text: "You have 1,234.5 credits left" }] }).creditos).toBe(1234.5);
    expect(leerSaldo({ content: [{ type: "text", text: "Hola" }] }).creditos).toBe(null);
    expect(leerSaldo({ structuredContent: { otro: 5 } }).creditos).toBe(null);
  });

  it("arma las consultas solo con parámetros declarados", () => {
    expect(consultasDeModelos(HERRAMIENTAS[1])).toEqual([{ tipo: "video", args: { action: "list", type: "video" } }, { tipo: "image", args: { action: "list", type: "image" } }]);
    expect(consultasDeModelos({ inputSchema: { properties: { action: { enum: ["recommend"] } } } })).toEqual([]);
    expect(consultasDeModelos(null)).toEqual([]);
  });

  it("resume modelos y deja en null lo que Higgsfield no declara", () => {
    const [a, b] = resumirModelos({ items: [{ id: "a", medias: [{ role: "image", max: 9 }, { role: "audio" }] }, { id: "b", parameters: [] }] });
    expect(a).toMatchObject({ primerCuadro: false, referencias: true, maxReferencias: 9, audio: true });
    expect(b).toMatchObject({ primerCuadro: null, referencias: null, audio: null });
  });
});

describe("conexión con Higgsfield", () => {
  it("publica el documento de la app sin sesión, con client_id igual a su dirección", async () => {
    const r = await call(new Request(ORIGIN + "/api/higgsfield/cliente.json"), cuentasEnv());
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toBe("application/json");
    expect(await r.json()).toMatchObject({ client_id: ORIGIN + "/api/higgsfield/cliente.json", redirect_uris: [ORIGIN + "/api/higgsfield/vuelta"], token_endpoint_auth_method: "none" });
  });

  it("conecta con PKCE, guarda el permiso cifrado, y lee créditos y modelos sin usar nada que genere", async () => {
    const { calls, usadas } = higgsfield();
    const env = cuentasEnv({ TOKEN_KEY });
    const { admin, llave } = await adminConLlave(env);
    const { ir, destino } = await conectar(admin);
    expect(ir.origin + ir.pathname).toBe("https://higgsfield.ai/_clerk/oauth/authorize");
    expect(Object.fromEntries(ir.searchParams)).toMatchObject({ resource: MCP_URL, code_challenge_method: "S256", client_id: ORIGIN + "/api/higgsfield/cliente.json" });
    expect(destino).toBe(ORIGIN + "/?higgsfield=conectado");
    expect(new URLSearchParams(calls[0].body).get("code_verifier").length).toBeGreaterThanOrEqual(43);
    const fila = await env.DB.prepare("SELECT cifrada FROM claves_servicio WHERE servicio = 'higgsfield'").first();
    expect(fila.cifrada).toMatch(/^v1:/);

    const saldo = await (await pedir(admin, "creditos")).json();
    expect(saldo.saldo).toEqual({ creditos: 812.5, plan: "plus" });
    const texto = await (await pedir(admin, "revisar")).text();
    expect(texto).not.toMatch(/acceso-1|renovar-1|privado@/);
    const { informe } = JSON.parse(texto);
    expect(informe.herramientas.nombres).toEqual(["balance", "models_explore", "generate_video", "otra_cosa"]);
    expect(informe.consultas[0].modelos[0]).toMatchObject({ id: "kling", primerCuadro: true });
    expect(new Set(usadas)).toEqual(new Set(["balance", "models_explore"]));
    // Las claves de siempre no se mezclan con esta conexión.
    expect((await (await admin.pedir("/api/admin/claves")).json()).claves.some((c) => c.servicio === "higgsfield")).toBe(false);

    expect((await (await pedir(admin, "desconectar")).json()).error.code).toBe("firma-admin");
    await huella(admin, llave);
    expect((await (await pedir(admin, "desconectar")).json()).higgsfield.conectado).toBe(false);
    expect(calls.at(-1).url).toMatch(/revoke$/);
  });

  it("el cliente MCP rechaza cualquier herramienta que genere", async () => {
    const { usadas } = higgsfield();
    await expect((await abrirMcp("acceso-1")).llamar("generate_video", {})).rejects.toThrow(/no está permitida/);
    expect(usadas).toEqual([]);
  });

  it("no acepta un regreso con otro state u otro emisor, ni sin sesión de administración", async () => {
    const { calls } = higgsfield();
    const env = cuentasEnv({ TOKEN_KEY });
    const { admin, llave } = await adminConLlave(env);
    await pedir(admin, "conectar");
    expect((await admin.pedir("/api/higgsfield/vuelta?code=c1&state=otro")).headers.get("Location")).toMatch(/fallo$/);
    await huella(admin, llave);
    const { ir } = await (await pedir(admin, "conectar")).json();
    const state = new URL(ir).searchParams.get("state");
    expect((await admin.pedir("/api/higgsfield/vuelta?code=c1&iss=https://malo.example&state=" + state)).headers.get("Location")).toMatch(/fallo$/);
    const ana = await invitada(env, admin);
    expect((await ana.pedir("/api/higgsfield/vuelta?code=c1&state=" + state)).headers.get("Location")).toMatch(/sin-permiso$/);
    expect((await ana.pedir(RUTA)).status).toBe(403);
    expect(calls).toEqual([]);
  });

  it("es personal: otra administración no la usa ni la reemplaza", async () => {
    higgsfield();
    const env = cuentasEnv({ TOKEN_KEY });
    const { admin } = await adminConLlave(env);
    await conectar(admin);
    const ana = await invitada(env, admin);
    await env.DB.prepare("UPDATE usuarios SET rol = 'admin' WHERE email = 'ana@example.com'").run();
    expect((await pedir(ana, "creditos")).status).toBe(409);
    expect((await pedir(ana, "conectar")).status).toBe(409);
    expect((await (await ana.pedir(RUTA)).json()).higgsfield).toMatchObject({ conectado: true, mia: false, por: "belkis@example.com" });
  });

  it("si Higgsfield rechaza el acceso, lo renueva una vez y guarda el permiso nuevo", async () => {
    let n = 0;
    const { calls } = higgsfield({
      tokens: () => jsonResponse({ access_token: "acceso-" + (++n), refresh_token: "renovar-" + n, expires_in: 3600 }),
      vale: (a) => a !== "Bearer acceso-1",
    });
    const { admin } = await adminConLlave(cuentasEnv({ TOKEN_KEY }));
    await conectar(admin);
    expect((await pedir(admin, "creditos")).status).toBe(200);
    expect((await pedir(admin, "creditos")).status).toBe(200);
    const accesos = calls.filter((c) => c.url.endsWith("/oauth/token")).map((c) => new URLSearchParams(c.body));
    expect(accesos).toHaveLength(2);
    expect(accesos[1].get("refresh_token")).toBe("renovar-1");
  });

  it("permiso vencido: pide volver a conectar; sin respuesta: no lo da por vencido", async () => {
    let respuesta = null;
    higgsfield({ tokens: (p) => p.get("grant_type") === "refresh_token" ? respuesta() : jsonResponse({ access_token: "a", refresh_token: "r", expires_in: 3600 }) });
    const env = cuentasEnv({ TOKEN_KEY });
    const { admin } = await adminConLlave(env);
    await conectar(admin);
    await vencer(env);
    respuesta = () => jsonResponse({}, 503);
    expect((await pedir(admin, "creditos")).status).toBe(502);
    respuesta = () => jsonResponse({ error: "invalid_grant" }, 400);
    expect((await pedir(admin, "creditos")).status).toBe(409);
    expect((await (await admin.pedir(RUTA)).json()).higgsfield.vencida).toBe(true);
  });

  it("sin TOKEN_KEY no deja conectar", async () => {
    higgsfield();
    const { admin } = await adminConLlave(cuentasEnv());
    expect((await pedir(admin, "conectar")).status).toBe(412);
  });
});
