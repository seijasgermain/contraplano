// Administración › Claves de servicios: registrar una clave probada (cifrada, nunca se devuelve), reemplazar a la de
// Cloudflare al instante, borrar (apaga el servicio), volver a la de Cloudflare, revisar sin gastar, todo con huella.
import { afterEach, describe, expect, it, vi } from "vitest";
import { crearAutenticador } from "./autenticador-falso.js";
import { ORIGIN, jsonResponse, mockUpstream } from "./helpers.js";
import { activar, crearAdmin, cuentasEnv, huella, invitada } from "./navegador.js";
import { leerPrueba, problemaDeClave, vistaDeClave } from "../../worker/dominio/claves-servicio.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

const NUEVA = "AIzaNUEVA-clave-de-gemini-9876";
const TOKEN_KEY = "secreto-para-cifrar-claves-123";

// Servicios falsos: la prueba gratis acepta solo NUEVA (o la de Cloudflare), y Gemini contesta quién llamó.
function servicios() {
  return mockUpstream((call) => {
    const clave = call.headers.get("x-goog-api-key") || call.headers.get("Authorization") || "";
    if (call.url.includes("/v1beta/models?pageSize=1")) return clave === NUEVA || clave === "secreto-gemini-123" ? jsonResponse({ models: [] }) : jsonResponse({ error: { message: "API key not valid" } }, 400);
    if (call.url.includes("/api/v3/balance")) return jsonResponse({ data: { balance: 0 } });
    return jsonResponse({ usada: clave });
  });
}

async function adminConLlave(env) {
  const admin = await crearAdmin(env);
  const llave = await crearAutenticador(ORIGIN);
  await activar(admin, llave);
  return { admin, llave };
}

const claves = (admin, body) => admin.pedir("/api/admin/claves", body ? { method: "POST", body } : {});
const gemini = (nav) => nav.pedir("/api/ai/gemini/v1beta/models/gemini-3.6-flash:generateContent", { method: "POST", body: { contents: [] } });

describe("reglas de las claves de servicio", () => {
  it("lee la prueba gratis de cada servicio", () => {
    expect(leerPrueba("gemini", 200, {})).toBe("funciona");
    expect(leerPrueba("gemini", 400, { error: { message: "API key not valid" } })).toBe("rechazada");
    expect(leerPrueba("claude", 401, {})).toBe("rechazada");
    expect(leerPrueba("wavespeed", 200, { data: { balance: 0 } })).toBe("sin-saldo");
    expect(leerPrueba("elevenlabs", 200, { character_count: 10, character_limit: 10 })).toBe("sin-saldo");
    expect(leerPrueba("openai", 503, null)).toBe("");
    expect(problemaDeClave("corta")).toMatch(/corta/);
    expect(problemaDeClave("con espacio adentro 123")).toMatch(/espacios/);
    expect(problemaDeClave(NUEVA)).toBe("");
  });

  it("muestra de dónde viene la clave y solo sus últimos 4 caracteres", () => {
    expect(vistaDeClave("gemini", null, "abcdefgh1234")).toMatchObject({ origen: "cloudflare", final4: "…1234", estado: "sin-probar" });
    expect(vistaDeClave("gemini", { cifrada: "v1:x", final4: "…9876", estado: "funciona" }, "abc")).toMatchObject({ origen: "app", final4: "…9876" });
    expect(vistaDeClave("gemini", { apagada: 1 }, "abc")).toMatchObject({ origen: "apagada", estado: "sin-clave" });
    expect(vistaDeClave("openai", null, "")).toMatchObject({ origen: "ninguna", estado: "sin-clave" });
  });
});

describe("Administración › Claves de servicios", () => {
  it("registrar una clave: la prueba, la guarda cifrada, nunca la devuelve y se usa al instante", async () => {
    const { calls } = servicios();
    const env = cuentasEnv({ TOKEN_KEY });
    const { admin, llave } = await adminConLlave(env);
    const antes = await (await claves(admin)).json();
    expect(antes.claves.find((c) => c.servicio === "gemini")).toMatchObject({ origen: "cloudflare", final4: "…-123" });

    // La huella de la activación sirve para este primer cambio.
    const guardada = await claves(admin, { accion: "guardar", servicio: "gemini", clave: NUEVA });
    const datos = await guardada.json();
    expect(guardada.status).toBe(200);
    expect(datos.mensaje).toMatch(/Ya se usa/);
    expect(JSON.stringify(datos)).not.toContain(NUEVA);
    expect(datos.claves.find((c) => c.servicio === "gemini")).toMatchObject({ origen: "app", final4: "…9876", estado: "funciona", cambiada_por: "belkis@example.com" });
    const fila = await env.DB.prepare("SELECT cifrada FROM claves_servicio WHERE servicio = 'gemini'").first();
    expect(fila.cifrada).toMatch(/^v1:/);
    expect(fila.cifrada).not.toContain(NUEVA);

    await gemini(admin);
    expect(calls.at(-1).headers.get("x-goog-api-key")).toBe(NUEVA);

    // Borrar apaga el servicio aunque Cloudflare tenga otra; volver a Cloudflare la recupera. Cada cambio con huella.
    const sinHuella = await claves(admin, { accion: "borrar", servicio: "gemini" });
    expect((await sinHuella.json()).error.code).toBe("firma-admin");
    await huella(admin, llave);
    const borrada = await (await claves(admin, { accion: "borrar", servicio: "gemini" })).json();
    expect(borrada.mensaje).toMatch(/conviene borrarla allí/);
    expect(borrada.claves.find((c) => c.servicio === "gemini").origen).toBe("apagada");
    expect((await gemini(admin)).status).toBe(412);
    await huella(admin, llave);
    await claves(admin, { accion: "usar-cloudflare", servicio: "gemini" });
    await gemini(admin);
    expect(calls.at(-1).headers.get("x-goog-api-key")).toBe("secreto-gemini-123");

    const eventos = (await (await admin.pedir("/api/admin/seguridad")).json()).eventos.map((e) => e.accion);
    expect(eventos).toEqual(expect.arrayContaining(["clave-guardada", "clave-borrada", "clave-cloudflare"]));
  });

  it("no guarda una clave que el servicio rechaza ni sin TOKEN_KEY", async () => {
    servicios();
    const env = cuentasEnv({ TOKEN_KEY });
    const { admin } = await adminConLlave(env);
    const mala = await claves(admin, { accion: "guardar", servicio: "gemini", clave: "AIzaMALA-clave-000000000" });
    expect(mala.status).toBe(400);
    expect((await mala.json()).error.message).toMatch(/rechazó/);
    const sinCifrado = cuentasEnv();
    const otra = await adminConLlave(sinCifrado);
    const respuesta = await claves(otra.admin, { accion: "guardar", servicio: "gemini", clave: NUEVA });
    expect(respuesta.status).toBe(412);
  });

  it("revisar todas marca el estado sin gastar y sin huella", async () => {
    servicios();
    const env = cuentasEnv({ TOKEN_KEY, GEMINI_API_KEY: "vencida-de-gemini-0000" });
    const { admin } = await adminConLlave(env);
    const datos = await (await claves(admin, { accion: "revisar-todas" })).json();
    expect(datos.revisadas.gemini).toBe("rechazada");
    expect(datos.revisadas.wavespeed).toBe("sin-saldo");
    expect(datos.claves.find((c) => c.servicio === "gemini").estado).toBe("rechazada");
  });

  it("solo la administración", async () => {
    servicios();
    const env = cuentasEnv({ TOKEN_KEY });
    const { admin } = await adminConLlave(env);
    const ana = await invitada(env, admin);
    expect((await ana.pedir("/api/admin/claves")).status).toBe(403);
  });
});
