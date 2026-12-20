// Prompts escritos en la nube (rutas-trabajos.js, casos/trabajos.js, flujos/prompts.js) con D1 falso y un Workflow falso.
import { afterEach, describe, expect, it, vi } from "vitest";
import { crearAutenticador } from "./autenticador-falso.js";
import { ORIGIN, mockUpstream, sse } from "./helpers.js";
import { activar, crearAdmin, cuentasEnv } from "./navegador.js";
import { EscribirPrompts } from "../../worker/flujos/prompts.js";
import { correrTrabajo } from "../../worker/casos/trabajos.js";

afterEach(() => vi.unstubAllGlobals());

const PROYECTO = "0123456789abcdef";
const lote = (indices) => ({ ruta: "/v1/messages", indices, cuerpo: { model: "claude-sonnet-5-5", max_tokens: 64000, messages: [{ role: "user", content: "Cortes: " + JSON.stringify(indices.map((index) => ({ index }))) }], output_config: { format: { type: "json_schema", schema: { type: "object", properties: { cuts: { type: "array", items: { type: "object", properties: { index: { type: "integer" }, image: { type: "string" }, video: { type: "string" }, inicio: { type: "string" }, marcas: { type: "array" } } } } } } } } } });
const pedido = (indices = [[1, 2], [3]]) => ({ proyecto: PROYECTO, proveedor: "claude", lotes: indices.map(lote) });

// Workflow falso: guarda las instancias creadas y las corre a mano como lo haría Cloudflare (con reintentos).
function workflowFalso(env) {
  const instancias = new Map();
  return {
    instancias,
    binding: {
      create: vi.fn(async ({ id, params }) => { instancias.set(id, { params, terminada: false }); return { id }; }),
      get: vi.fn(async (id) => ({ terminate: async () => { instancias.get(id).terminada = true; } })),
    },
    async correr(id) {
      const flujo = new EscribirPrompts({}, env);
      const step = { do: async (nombre, config, fn) => {
        const intentos = (config?.retries?.limit ?? 0) + 1;
        let ultimo;
        for (let i = 0; i < intentos; i++) {
          try { return await fn(); } catch (error) { ultimo = error; if (error.constructor.name === "NonRetryableError") break; }
        }
        throw ultimo;
      } };
      return flujo.run({ payload: instancias.get(id).params }, step);
    },
  };
}

async function preparar({ simulado = false, upstream } = {}) {
  const { calls } = mockUpstream(upstream);
  const env = cuentasEnv(simulado ? { SIMULADO: "si" } : {});
  const flujo = workflowFalso(env);
  env.PROMPTS = flujo.binding;
  const admin = await crearAdmin(env);
  await activar(admin, await crearAutenticador(ORIGIN));
  return { env, flujo, admin, calls };
}

const respuestaClaude = (indices) => sse([
  { type: "message_start", message: { model: "claude-sonnet-5-5", usage: { input_tokens: 1000, output_tokens: 0 } } },
  { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
  { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: JSON.stringify({ cuts: indices.map((index) => ({ index, image: "img " + index, video: "vid " + index })) }) } },
  { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 500 } },
  { type: "message_stop" },
]);

describe("prompts en la nube", () => {
  it("escribe cada lote, lo guarda y anota el gasto; la app lo lee aunque se haya ido", async () => {
    const { env, flujo, admin, calls } = await preparar({ upstream: async (call) => {
      const cuerpo = JSON.parse(call.body);
      expect(cuerpo.stream).toBe(true);
      expect(call.headers.get("x-api-key")).toBe("secreto-claude-123");
      return respuestaClaude(JSON.parse(cuerpo.messages[0].content.slice(8)).map((c) => c.index));
    } });
    const creado = await (await admin.pedir("/api/trabajos/prompts", { method: "POST", body: pedido() })).json();
    expect(creado).toMatchObject({ existente: false, total: 2 });
    // Otro pedido para el mismo proyecto mientras sigue: devuelve el mismo trabajo.
    expect((await (await admin.pedir("/api/trabajos/prompts", { method: "POST", body: pedido() })).json()).id).toBe(creado.id);
    expect(await flujo.correr(creado.id)).toBe("listo");
    expect(calls.filter((c) => String(c.url).includes("anthropic")).length).toBe(2);
    const leido = await (await admin.pedir("/api/trabajos/" + creado.id)).json();
    expect(leido).toMatchObject({ estado: "listo", hechos: 2, total: 2 });
    expect(JSON.parse(leido.lotes[0].respuesta.content[0].text).cuts.map((c) => c.index)).toEqual([1, 2]);
    // Lo ya traído no se vuelve a mandar.
    const sinRepetir = await (await admin.pedir("/api/trabajos/" + creado.id + "?vistos=0")).json();
    expect(sinRepetir.lotes[0].respuesta).toBeUndefined();
    expect(sinRepetir.lotes[1].respuesta).toBeDefined();
    const gastos = env.DB._db.prepare("SELECT detalle FROM gastos").all();
    expect(gastos.map((g) => g.detalle)).toEqual(["Prompts en la nube · lote 1", "Prompts en la nube · lote 2"]);
  });

  it("un lote que falla se reintenta; si sigue fallando, queda lo hecho y el trabajo dice por qué", async () => {
    let llamadas = 0;
    const { flujo, admin } = await preparar({ upstream: async (call) => {
      llamadas++;
      const indices = JSON.parse(JSON.parse(call.body).messages[0].content.slice(8)).map((c) => c.index);
      if (indices[0] === 3) return new Response(JSON.stringify({ error: { message: "sobrecarga" } }), { status: 529, headers: { "Content-Type": "application/json" } });
      return respuestaClaude(indices);
    } });
    const { id } = await (await admin.pedir("/api/trabajos/prompts", { method: "POST", body: pedido() })).json();
    expect(await flujo.correr(id)).toBe("fallo");
    expect(llamadas).toBe(1 + 3);
    const leido = await (await admin.pedir("/api/trabajos/" + id)).json();
    expect(leido).toMatchObject({ estado: "fallo", hechos: 1 });
    expect(leido.error).toMatch(/529/);
    expect(leido.lotes.map((l) => l.estado)).toEqual(["listo", "pendiente"]);
  });

  it("una clave rechazada no se reintenta", async () => {
    let llamadas = 0;
    const { flujo, admin } = await preparar({ upstream: async () => { llamadas++; return new Response("{}", { status: 401, headers: { "Content-Type": "application/json" } }); } });
    const { id } = await (await admin.pedir("/api/trabajos/prompts", { method: "POST", body: pedido([[1]]) })).json();
    expect(await flujo.correr(id)).toBe("fallo");
    expect(llamadas).toBe(1);
  });

  it("detener corta el Workflow y no se escribe lo que falta", async () => {
    const { flujo, admin, calls } = await preparar();
    const { id } = await (await admin.pedir("/api/trabajos/prompts", { method: "POST", body: pedido() })).json();
    expect(await (await admin.pedir("/api/trabajos/" + id + "/detener", { method: "POST" })).json()).toEqual({ detenido: true });
    expect(flujo.instancias.get(id).terminada).toBe(true);
    expect(await flujo.correr(id)).toBe("detenido");
    expect(calls.filter((c) => String(c.url).includes("anthropic")).length).toBe(0);
  });

  it("en modo simulado no sale a la IA ni gasta", async () => {
    const { env, flujo, admin, calls } = await preparar({ simulado: true });
    const { id } = await (await admin.pedir("/api/trabajos/prompts", { method: "POST", body: pedido() })).json();
    expect(await flujo.correr(id)).toBe("listo");
    expect(calls.filter((c) => String(c.url).includes("anthropic")).length).toBe(0);
    expect(env.DB._db.prepare("SELECT COUNT(*) AS n FROM gastos").get().n).toBe(0);
  });

  it("pide la llave del dispositivo", async () => {
    const { admin } = await preparar();
    // Sin cookie de gasto no se puede crear.
    const cookie = admin.cookies.get("cp_gasto");
    admin.cookies.delete("cp_gasto");
    expect((await (await admin.pedir("/api/trabajos/prompts", { method: "POST", body: pedido() })).json()).error.code).toBe("llave-falta");
    admin.cookies.set("cp_gasto", cookie);
    expect((await admin.pedir("/api/trabajos/prompts", { method: "POST", body: pedido(), headers: { "X-Contraplano-Costo": "3.1" } })).status).toBe(200);
  });

  it("valida lo que manda la app y otra cuenta no ve el trabajo", async () => {
    const { admin } = await preparar();
    expect((await admin.pedir("/api/trabajos/prompts", { method: "POST", body: { ...pedido(), proveedor: "wavespeed" } })).status).toBe(400);
    expect((await admin.pedir("/api/trabajos/prompts", { method: "POST", body: { ...pedido(), lotes: [{ ...lote([1]), ruta: "/v1/otra" }] } })).status).toBe(400);
    expect((await admin.pedir("/api/trabajos/tp" + "0".repeat(24))).status).toBe(404);
  });

  it("sin Workflow, la app escribe como antes", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const admin = await crearAdmin(env);
    const sin = await admin.pedir("/api/trabajos/prompts", { method: "POST", body: pedido() });
    expect(sin.status).toBe(501);
    expect((await sin.json()).error.code).toBe("sin-trabajos");
  });

  it("correrTrabajo recorre solo lo pendiente", async () => {
    const hechos = [];
    const paso = (nombre, fn) => fn();
    expect(await correrTrabajo("t", { pendientes: async () => [1, 3], paso, lote: async (id, n) => { hechos.push(n); return "listo"; }, marcar: async () => {} })).toBe("listo");
    expect(hechos).toEqual([1, 3]);
  });
});
