// Cuentas propias: primera administradora, entrar, sesiones, invitaciones, cambio de clave,
// administración, límite de gasto y Drive por usuario. Base de datos falsa (SQLite en memoria).
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../../worker/index.js";
import { d1Falso } from "./d1-falso.js";
import { entrarConGoogle } from "./google-falso.js";
import { ORIGIN, appRequest, jsonResponse, makeCtx, makeEnv, memoryKv, mockUpstream, sse } from "./helpers.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const CLAVE = "una-clave-larga-1";
const call = async (request, env) => worker.fetch(request, env, makeCtx());
const cookieDe = (response) => (response.headers.get("Set-Cookie") || "").split(";")[0];
// Sin Google configurado: todas las cuentas entran con contraseña (las pruebas con Google están en google.test.js).
const cuentasEnv = (extra = {}) => makeEnv({ DB: d1Falso(), GOOGLE_CLIENT_SECRET: "", ...extra });

// Petición de la app con la cookie de sesión de la app (Access sigue presente salvo que se diga).
const pedir = (path, { cookie = "", ...opciones } = {}) => appRequest(path, { ...opciones, headers: { ...(opciones.headers || {}), ...(cookie ? { Cookie: cookie } : {}) } });

async function crearAdmin(env) {
  const response = await call(await pedir("/api/auth/primer-admin", { method: "POST", body: { email: "Belkis@Example.com ", nombre: "Belkis", clave: CLAVE } }), env);
  expect(response.status).toBe(200);
  return cookieDe(response);
}

async function invitar(env, adminCookie, body) {
  const response = await call(await pedir("/api/admin/invitar", { method: "POST", cookie: adminCookie, body }), env);
  const data = await response.json();
  return { response, data, token: data.enlace ? new URL(data.enlace).searchParams.get("enlace") : "" };
}

describe("sin base de datos todo sigue como antes", () => {
  it("estado dice que no hay cuentas y el proxy no pide sesión", async () => {
    mockUpstream(() => jsonResponse({ items: [] }));
    const env = makeEnv();
    expect(await (await call(await pedir("/api/auth/estado"), env)).json()).toEqual({ cuentas: false });
    expect((await call(await pedir("/api/ai/youtube/youtube/v3/videos?id=a"), env)).status).toBe(200);
  });
});

describe("primera administradora", () => {
  it("se crea una sola vez, entra sola y hereda la conexión de Drive", async () => {
    mockUpstream();
    const env = cuentasEnv({ CONTRAPLANO: memoryKv({ "google:refresh": "rt-de-belkis" }) });
    expect(await (await call(await pedir("/api/auth/estado"), env)).json()).toEqual({ cuentas: true, usuario: null, primerAdmin: true, google: false });
    const cookie = await crearAdmin(env);
    expect(cookie).toMatch(/^cp_sesion=/);
    const estado = await (await call(await pedir("/api/auth/estado", { cookie }), env)).json();
    expect(estado.usuario).toMatchObject({ email: "belkis@example.com", rol: "admin", limite_usd: null });
    expect(estado.primerAdmin).toBe(false);
    const id = estado.usuario.id;
    expect(env.CONTRAPLANO.data.get("google:refresh:" + id)).toBe("rt-de-belkis");
    expect(env.CONTRAPLANO.data.has("google:refresh")).toBe(false);
    const otra = await call(await pedir("/api/auth/primer-admin", { method: "POST", body: { email: "otra@example.com", clave: CLAVE } }), env);
    expect(otra.status).toBe(409);
  });

  it("sin Access exigido, solo el correo de ADMIN_EMAIL puede crearla", async () => {
    mockUpstream();
    const env = cuentasEnv({ CLOUDFLARE_ACCESS: "no", ADMIN_EMAIL: "belkis@example.com" });
    const intruso = await call(await pedir("/api/auth/primer-admin", { token: null, method: "POST", body: { email: "intruso@example.com", clave: CLAVE } }), env);
    expect(intruso.status).toBe(403);
    const buena = await call(await pedir("/api/auth/primer-admin", { token: null, method: "POST", body: { email: "belkis@example.com", clave: CLAVE } }), env);
    expect(buena.status).toBe(200);
  });

  it("rechaza una contraseña corta", async () => {
    mockUpstream();
    const response = await call(await pedir("/api/auth/primer-admin", { method: "POST", body: { email: "b@example.com", clave: "corta" } }), cuentasEnv());
    expect(response.status).toBe(400);
    expect((await response.json()).error.message).toMatch(/10 caracteres/);
  });
});

describe("entrar y salir", () => {
  it("la cookie de sesión es segura y no la puede leer la página", async () => {
    mockUpstream();
    const env = cuentasEnv();
    await crearAdmin(env);
    const response = await call(await pedir("/api/auth/entrar", { method: "POST", body: { email: "belkis@example.com", clave: CLAVE } }), env);
    const cookie = response.headers.get("Set-Cookie");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Max-Age=2592000");
    expect(JSON.stringify(await response.json())).not.toContain("clave_hash");
  });

  it("contraseña incorrecta: mismo mensaje exista o no la cuenta, y bloqueo tras 5 intentos", async () => {
    mockUpstream();
    const env = cuentasEnv();
    await crearAdmin(env);
    const intento = async (email, clave) => call(await pedir("/api/auth/entrar", { method: "POST", body: { email, clave } }), env);
    const noExiste = await (await intento("nadie@example.com", "x")).json();
    const mala = await (await intento("belkis@example.com", "mala-clave-123")).json();
    expect(noExiste.error.message).toBe(mala.error.message);
    for (let i = 0; i < 3; i++) await intento("belkis@example.com", "mala-clave-123");
    const quinta = await intento("belkis@example.com", "mala-clave-123");
    expect((await quinta.json()).error.message).toMatch(/Demasiados intentos/);
    const buena = await intento("belkis@example.com", CLAVE);
    expect(buena.status).toBe(401);
    expect((await buena.json()).error.message).toMatch(/Demasiados intentos/);
  });

  it("salir borra la sesión", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const cookie = await crearAdmin(env);
    const salir = await call(await pedir("/api/auth/salir", { method: "POST", cookie }), env);
    expect(salir.headers.get("Set-Cookie")).toContain("Max-Age=0");
    expect((await (await call(await pedir("/api/auth/estado", { cookie }), env)).json()).usuario).toBeNull();
  });

  it("sin sesión, el proxy y Drive responden 401 con código sin-sesion", async () => {
    mockUpstream();
    const env = cuentasEnv();
    await crearAdmin(env);
    const proxy = await call(await pedir("/api/keys"), env);
    expect(proxy.status).toBe(401);
    expect((await proxy.json()).error.code).toBe("sin-sesion");
    expect((await call(await pedir("/api/drive/status"), env)).status).toBe(401);
    expect((await call(await pedir("/api/drive/connect"), env)).headers.get("Content-Type")).toContain("text/html");
  });

  it("una sesión vencida ya no sirve", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const cookie = await crearAdmin(env);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 31 * 86400 * 1000);
    expect((await call(await pedir("/api/keys", { cookie }), env)).status).toBe(401);
  });

  it("la sesión se renueva cuando le queda menos de la mitad", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const cookie = await crearAdmin(env);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 20 * 86400 * 1000);
    const response = await call(await pedir("/api/keys", { cookie }), env);
    expect(response.status).toBe(200);
    expect(response.headers.get("Set-Cookie")).toContain(cookie);
  });
});

describe("invitaciones y enlaces", () => {
  it("la administradora invita, el enlace se usa una sola vez y crea la cuenta con límite de US$ 10", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const admin = await crearAdmin(env);
    const { data, token } = await invitar(env, admin, { email: "ana@example.com" });
    expect(data.enlace.startsWith(ORIGIN + "/?enlace=")).toBe(true);
    expect(await (await call(await pedir("/api/auth/enlace?token=" + token), env)).json()).toEqual({ tipo: "invitacion", email: "ana@example.com", google: false, clave: true });
    const aceptar = await call(await pedir("/api/auth/enlace", { method: "POST", body: { token, nombre: "Ana", clave: CLAVE } }), env);
    expect(aceptar.status).toBe(200);
    expect((await aceptar.json()).usuario).toMatchObject({ email: "ana@example.com", rol: "usuario", limite_usd: 10 });
    const otraVez = await call(await pedir("/api/auth/enlace", { method: "POST", body: { token, clave: CLAVE } }), env);
    expect(otraVez.status).toBe(404);
  });

  it("un usuario común no puede invitar ni ver la administración", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const admin = await crearAdmin(env);
    const { token } = await invitar(env, admin, { email: "ana@example.com" });
    const ana = cookieDe(await call(await pedir("/api/auth/enlace", { method: "POST", body: { token, clave: CLAVE } }), env));
    expect((await call(await pedir("/api/admin/usuarios", { cookie: ana }), env)).status).toBe(403);
    expect((await invitar(env, ana, { email: "x@example.com" })).response.status).toBe(403);
  });

  it("el enlace de invitación vence a los 7 días", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const admin = await crearAdmin(env);
    const { token } = await invitar(env, admin, { email: "ana@example.com" });
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 8 * 86400 * 1000);
    expect((await call(await pedir("/api/auth/enlace?token=" + token), env)).status).toBe(404);
  });

  it("enlace de nueva contraseña: cambia la clave y cierra las sesiones viejas", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const admin = await crearAdmin(env);
    const { token } = await invitar(env, admin, { email: "ana@example.com" });
    const anaVieja = cookieDe(await call(await pedir("/api/auth/enlace", { method: "POST", body: { token, clave: CLAVE } }), env));
    const usuarios = (await (await call(await pedir("/api/admin/usuarios", { cookie: admin }), env)).json()).usuarios;
    const ana = usuarios.find((u) => u.email === "ana@example.com");
    const enlace = await (await call(await pedir("/api/admin/enlace-clave", { method: "POST", cookie: admin, body: { usuario_id: ana.id } }), env)).json();
    const tokenClave = new URL(enlace.enlace).searchParams.get("enlace");
    expect((await (await call(await pedir("/api/auth/enlace?token=" + tokenClave), env)).json()).tipo).toBe("clave");
    expect((await call(await pedir("/api/auth/enlace", { method: "POST", body: { token: tokenClave, clave: "otra-clave-larga-2" } }), env)).status).toBe(200);
    expect((await call(await pedir("/api/keys", { cookie: anaVieja }), env)).status).toBe(401);
    expect((await call(await pedir("/api/auth/entrar", { method: "POST", body: { email: "ana@example.com", clave: "otra-clave-larga-2" } }), env)).status).toBe(200);
  });
});

describe("administración", () => {
  it("cambia el límite, desactiva una cuenta y no deja quitarse el acceso a sí misma", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const admin = await crearAdmin(env);
    const { token } = await invitar(env, admin, { email: "ana@example.com", limite_usd: 5 });
    const ana = cookieDe(await call(await pedir("/api/auth/enlace", { method: "POST", body: { token, clave: CLAVE } }), env));
    const lista = (await (await call(await pedir("/api/admin/usuarios", { cookie: admin }), env)).json()).usuarios;
    const idAna = lista.find((u) => u.email === "ana@example.com").id;
    const idAdmin = lista.find((u) => u.rol === "admin").id;
    const cambio = await (await call(await pedir("/api/admin/usuario", { method: "POST", cookie: admin, body: { usuario_id: idAna, limite_usd: 25 } }), env)).json();
    expect(cambio.usuario.limite_usd).toBe(25);
    await call(await pedir("/api/admin/usuario", { method: "POST", cookie: admin, body: { usuario_id: idAna, activo: false } }), env);
    expect((await call(await pedir("/api/keys", { cookie: ana }), env)).status).toBe(401);
    expect((await call(await pedir("/api/auth/entrar", { method: "POST", body: { email: "ana@example.com", clave: CLAVE } }), env)).status).toBe(401);
    expect((await call(await pedir("/api/admin/usuario", { method: "POST", cookie: admin, body: { usuario_id: idAdmin, activo: false } }), env)).status).toBe(400);
  });
});

// La llave del dispositivo se prueba en llaves.test.js; aquí se apaga para mirar solo el límite.
describe("gasto y límite mensual", () => {
  async function anaConLimite(env, limite) {
    const admin = await crearAdmin(env);
    const { token } = await invitar(env, admin, { email: "ana@example.com", limite_usd: limite });
    return { admin, ana: cookieDe(await call(await pedir("/api/auth/enlace", { method: "POST", body: { token, clave: CLAVE } }), env)) };
  }

  it("la nube anota el costo de cada respuesta de texto al usuario", async () => {
    mockUpstream(() => sse([
      { type: "message_start", message: { id: "m", model: "claude-opus-5-5", content: [], usage: { input_tokens: 1000000 } } },
      { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 100000 } },
      { type: "message_stop" },
    ]));
    const env = cuentasEnv({ LLAVE_GASTO: "no" });
    const { ana } = await anaConLimite(env, 50);
    const response = await call(await pedir("/api/ai/claude/v1/messages", { method: "POST", cookie: ana, body: { model: "claude-opus-5-5", messages: [] } }), env);
    await response.text();
    await new Promise((resolve) => setTimeout(resolve, 10));
    const mio = await (await call(await pedir("/api/auth/mi-gasto", { cookie: ana }), env)).json();
    expect(mio).toEqual({ mes: 6, limite_usd: 50 });
  });

  it("al llegar al límite, las llamadas que cuestan se frenan con 402 y un mensaje claro", async () => {
    const { calls } = mockUpstream(() => jsonResponse({}));
    const env = cuentasEnv({ LLAVE_GASTO: "no" });
    const { admin, ana } = await anaConLimite(env, 1);
    const gasto = await call(await pedir("/api/auth/gasto", { method: "POST", cookie: ana, body: { proveedor: "wavespeed", modelo: "MAGI-2", costo: 1.2, detalle: "Video del corte 03" } }), env);
    expect((await gasto.json()).mes).toBe(1.2);
    const antes = calls.length;
    const frenada = await call(await pedir("/api/ai/gemini/v1beta/models/gemini-3.6-flash:generateContent", { method: "POST", cookie: ana, body: { contents: [] } }), env);
    expect(frenada.status).toBe(402);
    expect((await frenada.json()).error.message).toMatch(/límite de US\$ 1\.00/);
    expect(calls.length).toBe(antes);
    // Lo gratis (YouTube, Deezer) sigue funcionando.
    expect((await call(await pedir("/api/ai/deezer/search/track?q=x", { cookie: ana }), env)).status).toBe(200);
    // La administradora no tiene límite.
    expect((await call(await pedir("/api/ai/wavespeed/api/v3/sand-ai/magi-2/image-to-video", { method: "POST", cookie: admin, body: {} }), env)).status).toBe(200);
    const resumen = (await (await call(await pedir("/api/admin/usuarios", { cookie: admin }), env)).json()).usuarios.find((u) => u.email === "ana@example.com");
    expect(resumen.gasto_mes).toBe(1.2);
  });

  it("rechaza gastos reportados raros", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const { ana } = await anaConLimite(env, 10);
    expect((await call(await pedir("/api/auth/gasto", { method: "POST", cookie: ana, body: { proveedor: "otro", costo: 1 } }), env)).status).toBe(400);
    expect((await call(await pedir("/api/auth/gasto", { method: "POST", cookie: ana, body: { proveedor: "wavespeed", costo: -1 } }), env)).status).toBe(400);
  });
});

describe("Drive por usuario", () => {
  it("cada usuario guarda su propio permiso, cifrado con TOKEN_KEY", async () => {
    mockUpstream(() => jsonResponse({ access_token: "at", refresh_token: "rt-de-ana", expires_in: 3600 }));
    const env = cuentasEnv({ TOKEN_KEY: "secreto-para-cifrar", GOOGLE_CLIENT_SECRET: "secreto-google-123" });
    const admin = await crearAdmin(env);
    await invitar(env, admin, { email: "ana@gmail.com" });
    const { cookie: ana } = await entrarConGoogle(env);
    mockUpstream(() => jsonResponse({ access_token: "at", refresh_token: "rt-de-ana", expires_in: 3600 }));
    await call(await pedir("/api/drive/callback?code=c&state=s1", { cookie: ana + "; cp_drive_state=s1" }), env);
    const claves = [...env.CONTRAPLANO.data.keys()].filter((k) => k.startsWith("google:refresh:"));
    expect(claves).toHaveLength(1);
    const guardado = env.CONTRAPLANO.data.get(claves[0]);
    expect(guardado.startsWith("v1:")).toBe(true);
    expect(guardado).not.toContain("rt-de-ana");
    expect(await (await call(await pedir("/api/drive/status", { cookie: ana }), env)).json()).toEqual({ configured: true, connected: true });
    expect(await (await call(await pedir("/api/drive/status", { cookie: admin }), env)).json()).toEqual({ configured: true, connected: false });
    const tokenAna = await (await call(await pedir("/api/drive/token", { method: "POST", cookie: ana }), env)).json();
    expect(tokenAna.access_token).toBe("at");
  });
});
