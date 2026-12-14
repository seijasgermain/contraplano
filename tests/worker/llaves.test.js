// Llave del dispositivo para gastar: crear con huella, permiso de 30 días, gasto grande con huella al momento,
// aprobación de equipos nuevos y control de la administración (renovar, quitar, quitar todas, bloquear todo).
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../../worker/index.js";
import { d1Falso } from "./d1-falso.js";
import { crearAutenticador } from "./autenticador-falso.js";
import { ORIGIN, appRequest, makeCtx, makeEnv, mockUpstream } from "./helpers.js";
import { activaAlCrear, costoEstimado, estadoDeLlave, gasta, nombreDeEquipo } from "../../worker/dominio/llaves.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const CLAVE = "una-clave-larga-1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36";
const call = async (request, env) => worker.fetch(request, env, makeCtx());
const cuentasEnv = (extra = {}) => makeEnv({ DB: d1Falso(), GOOGLE_CLIENT_SECRET: "", ...extra });

// Un "navegador": guarda sus cookies (sesión y permiso de gasto) como lo haría el de verdad.
function navegador(env) {
  const cookies = new Map();
  const guardar = (response) => {
    for (const linea of response.headers.getSetCookie?.() || [response.headers.get("Set-Cookie")].filter(Boolean)) {
      const [par, ...resto] = linea.split(";");
      const [nombre, valor] = par.split("=");
      if (/Max-Age=0/.test(resto.join(";")) || !valor) cookies.delete(nombre.trim());
      else cookies.set(nombre.trim(), valor);
    }
    return response;
  };
  const pedir = async (path, { headers = {}, ...opciones } = {}) => {
    const cookie = [...cookies].map(([n, v]) => n + "=" + v).join("; ");
    return guardar(await call(await appRequest(path, { ...opciones, headers: { "User-Agent": ANDROID, ...headers, ...(cookie ? { Cookie: cookie } : {}) } }), env));
  };
  return { cookies, pedir, guardar };
}

async function crearAdmin(env) {
  const nav = navegador(env);
  expect((await nav.pedir("/api/auth/primer-admin", { method: "POST", body: { email: "belkis@example.com", nombre: "Belkis", clave: CLAVE } })).status).toBe(200);
  return nav;
}

async function invitada(env, admin, email = "ana@example.com") {
  const datos = await (await admin.pedir("/api/admin/invitar", { method: "POST", body: { email } })).json();
  const nav = navegador(env);
  const token = new URL(datos.enlace).searchParams.get("enlace");
  expect((await nav.pedir("/api/auth/enlace", { method: "POST", body: { token, clave: CLAVE } })).status).toBe(200);
  return nav;
}

async function activar(nav, autenticador) {
  const opciones = await (await nav.pedir("/api/auth/llave/registro-opciones", { method: "POST", body: {} })).json();
  return (await nav.pedir("/api/auth/llave/registro", { method: "POST", body: { respuesta: await autenticador.registrar(opciones) } })).json();
}

async function huella(nav, autenticador) {
  const opciones = await (await nav.pedir("/api/auth/llave/firma-opciones", { method: "POST", body: {} })).json();
  return nav.pedir("/api/auth/llave/firma", { method: "POST", body: { respuesta: await autenticador.firmar(opciones) } });
}

const gemini = (nav) => nav.pedir("/api/ai/gemini/v1beta/models/gemini-3.6-flash:generateContent", { method: "POST", body: { contents: [] } });
const videoLargo = (nav) => nav.pedir("/api/ai/wavespeed/api/v3/bytedance/seedance-2.5-flash/image-to-video", { method: "POST", body: { image: "x", prompt: "p", duration: 15, resolution: "720p" } });

describe("reglas de la llave", () => {
  it("estado, primer equipo de la administración, nombre del equipo y qué gasta", () => {
    expect(estadoDeLlave({ estado: "activa", vence: 200 }, 100)).toBe("activa");
    expect(estadoDeLlave({ estado: "activa", vence: 100 }, 100)).toBe("vencida");
    expect(estadoDeLlave({ estado: "pendiente", vence: 0 }, 100)).toBe("pendiente");
    expect(activaAlCrear({ rol: "admin", hayLlaveDeAdmin: false, libre: false })).toBe(true);
    expect(activaAlCrear({ rol: "admin", hayLlaveDeAdmin: true, libre: false })).toBe(false);
    expect(activaAlCrear({ rol: "admin", hayLlaveDeAdmin: true, libre: true })).toBe(true);
    expect(activaAlCrear({ rol: "usuario", hayLlaveDeAdmin: false, libre: true })).toBe(false);
    expect(nombreDeEquipo(ANDROID)).toBe("Android · Chrome");
    expect(nombreDeEquipo("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1")).toBe("iPhone · Safari");
    expect(gasta("wavespeed", "/api/v3/media/upload/binary", "POST")).toBe(false);
    expect(gasta("wavespeed", "/api/v3/balance", "GET")).toBe(false);
    expect(gasta("wavespeed", "/api/v3/sand-ai/magi-2/image-to-video", "POST")).toBe(true);
    expect(gasta("youtube", "/youtube/v3/videos", "GET")).toBe(false);
  });

  it("estima el costo con el modelo, la resolución y los segundos, o con lo que declara la app", () => {
    expect(costoEstimado("wavespeed", "/api/v3/bytedance/seedance-2.5-flash/image-to-video", { duration: 15, resolution: "720p" })).toBeCloseTo(3.24);
    expect(costoEstimado("wavespeed", "/api/v3/sand-ai/magi-2/image-to-video", { duration: 5 })).toBeCloseTo(0.4);
    expect(costoEstimado("wavespeed", "/api/v3/google/nano-banana-2.1/edit", { resolution: "2k" })).toBeCloseTo(0.054);
    expect(costoEstimado("wavespeed", "/api/v3/sync/lipsync-3", {}, 2.4)).toBeCloseTo(2.4);
    expect(costoEstimado("gemini", "/v1beta/models/x:generateContent", null, "abc")).toBe(0);
  });
});

describe("llave del dispositivo", () => {
  it("sin llave no se gasta; la administración activa su primer equipo con la huella y ya gasta 30 días", async () => {
    const { calls } = mockUpstream();
    const env = cuentasEnv();
    const admin = await crearAdmin(env);
    const sin = await gemini(admin);
    expect(sin.status).toBe(403);
    expect((await sin.json()).error).toMatchObject({ code: "llave-falta" });
    expect(calls.length).toBe(0);
    // Lo que no gasta sigue igual.
    expect((await admin.pedir("/api/ai/deezer/search/track?q=x")).status).toBe(200);

    const telefono = await crearAutenticador(ORIGIN);
    const activada = await activar(admin, telefono);
    expect(activada).toMatchObject({ estado: "activa", llave: { nombre: "Android · Chrome", estado: "activa" } });
    expect(admin.cookies.has("cp_gasto")).toBe(true);
    expect((await gemini(admin)).status).toBe(200);
    const estado = await (await admin.pedir("/api/auth/llave/estado")).json();
    expect(estado.estado).toBe("activa");
    expect(estado.vence - Date.now() / 1000).toBeGreaterThan(29 * 86400);
  });

  it("la cookie de gasto sola no sirve con otra sesión (robada o tras cerrar sesión)", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const admin = await crearAdmin(env);
    await activar(admin, await crearAutenticador(ORIGIN));
    const ladron = navegador(env);
    expect((await ladron.pedir("/api/auth/entrar", { method: "POST", body: { email: "belkis@example.com", clave: CLAVE } })).status).toBe(200);
    ladron.cookies.set("cp_gasto", admin.cookies.get("cp_gasto"));
    expect((await gemini(ladron)).status).toBe(403);
    // Ni puede crear una llave activa: queda esperando aprobación.
    const suya = await activar(ladron, await crearAutenticador(ORIGIN));
    expect(suya.estado).toBe("pendiente");
    expect((await gemini(ladron)).status).toBe(403);
  });

  it("una firma de otro sitio no vale", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const admin = await crearAdmin(env);
    const telefono = await crearAutenticador(ORIGIN);
    await activar(admin, telefono);
    const opciones = await (await admin.pedir("/api/auth/llave/firma-opciones", { method: "POST", body: {} })).json();
    const falsa = await admin.pedir("/api/auth/llave/firma", { method: "POST", body: { respuesta: await telefono.firmar(opciones, { otroOrigen: "https://falso.example" }) } });
    expect(falsa.status).toBe(400);
  });

  it("un gasto grande (más de US$ 2) pide la huella al momento, y cada huella sirve una sola vez", async () => {
    const { calls } = mockUpstream();
    const env = cuentasEnv();
    const admin = await crearAdmin(env);
    const telefono = await crearAutenticador(ORIGIN);
    await activar(admin, telefono);
    // Recién activada, la huella de la activación sirve para el primero.
    expect((await videoLargo(admin)).status).toBe(200);
    const segundo = await videoLargo(admin);
    expect(segundo.status).toBe(403);
    expect((await segundo.json()).error.code).toBe("firma");
    const antes = calls.length;
    expect((await huella(admin, telefono)).status).toBe(200);
    expect((await videoLargo(admin)).status).toBe(200);
    expect(calls.length).toBe(antes + 1);
    // Lo que declara la app también cuenta (lipsync: la nube no sabe cuánto dura el audio).
    const lip = await admin.pedir("/api/ai/wavespeed/api/v3/sync/lipsync-3", { method: "POST", body: { video: "v", audio: "a" }, headers: { "X-Contraplano-Costo": "2.5" } });
    expect((await lip.json()).error.code).toBe("firma");
    // Un gasto chico no pide nada.
    expect((await admin.pedir("/api/ai/wavespeed/api/v3/sand-ai/magi-2/image-to-video", { method: "POST", body: { duration: 5 } })).status).toBe(200);
  });

  it("al vencer, la huella la renueva 30 días más", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const admin = await crearAdmin(env);
    const telefono = await crearAutenticador(ORIGIN);
    await activar(admin, telefono);
    await env.DB.prepare("UPDATE llaves SET vence = 1").run();
    const vencida = await gemini(admin);
    expect((await vencida.json()).error.code).toBe("llave-vencida");
    expect((await huella(admin, telefono)).status).toBe(200);
    expect((await gemini(admin)).status).toBe(200);
  });

  it("un equipo de una persona invitada espera aprobación; la administración aprueba con su huella", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const admin = await crearAdmin(env);
    const llaveAdmin = await crearAutenticador(ORIGIN);
    await activar(admin, llaveAdmin);
    const ana = await invitada(env, admin);
    const telefonoAna = await crearAutenticador(ORIGIN);
    expect((await activar(ana, telefonoAna)).estado).toBe("pendiente");
    const espera = await huella(ana, telefonoAna);
    expect((await espera.json()).error.code).toBe("llave-pendiente");

    const lista = (await (await admin.pedir("/api/admin/llaves")).json()).llaves;
    const deAna = lista.find((l) => l.email === "ana@example.com");
    expect(deAna).toMatchObject({ estado: "pendiente", nombre: "Android · Chrome" });
    expect(JSON.stringify(lista)).not.toMatch(/clave_publica/);
    // Cada cambio pide la huella de la administración (la de activar ya se usó en... nada: sirve una vez).
    expect((await admin.pedir("/api/admin/llaves", { method: "POST", body: { accion: "aprobar", llave_id: deAna.id } })).status).toBe(200);
    const otra = await admin.pedir("/api/admin/llaves", { method: "POST", body: { accion: "renovar", llave_id: deAna.id } });
    expect((await otra.json()).error.code).toBe("firma-admin");

    expect((await huella(ana, telefonoAna)).status).toBe(200);
    expect((await gemini(ana)).status).toBe(200);
    // Ana no administra llaves.
    expect((await ana.pedir("/api/admin/llaves")).status).toBe(403);
  });

  it("la administración renueva una vencida, quita una llave al instante, quita todas y bloquea todo", async () => {
    mockUpstream();
    const env = cuentasEnv();
    const admin = await crearAdmin(env);
    const llaveAdmin = await crearAutenticador(ORIGIN);
    await activar(admin, llaveAdmin);
    const ana = await invitada(env, admin);
    const telefonoAna = await crearAutenticador(ORIGIN);
    await activar(ana, telefonoAna);
    const accion = async (body) => {
      expect((await huella(admin, llaveAdmin)).status).toBe(200);
      return admin.pedir("/api/admin/llaves", { method: "POST", body });
    };
    const idAna = () => admin.pedir("/api/admin/llaves").then((r) => r.json()).then((d) => d.llaves.find((l) => l.email === "ana@example.com"));
    await admin.pedir("/api/admin/llaves", { method: "POST", body: { accion: "aprobar", llave_id: (await idAna()).id } });
    await huella(ana, telefonoAna);
    expect((await gemini(ana)).status).toBe(200);

    // Renovar una vencida: queda activa sin otra huella de Ana.
    await env.DB.prepare("UPDATE llaves SET vence = 1 WHERE usuario_id = (SELECT id FROM usuarios WHERE email = 'ana@example.com')").run();
    expect((await gemini(ana)).status).toBe(403);
    expect((await idAna()).estado).toBe("vencida");
    expect((await accion({ accion: "renovar", llave_id: (await idAna()).id })).status).toBe(200);
    expect((await gemini(ana)).status).toBe(200);

    // Quitar: el siguiente gasto ya falla aunque tenga la cookie, y su huella ya no sirve.
    expect((await accion({ accion: "quitar", llave_id: (await idAna()).id })).status).toBe(200);
    expect((await (await gemini(ana)).json()).error.code).toBe("llave-falta");
    const opciones = await ana.pedir("/api/auth/llave/firma-opciones", { method: "POST", body: {} });
    expect((await opciones.json()).error.code).toBe("llave-falta");

    // Quitar todas las de una persona y bloquear todo (queda solo el equipo desde el que se toca).
    const otroAna = await crearAutenticador(ORIGIN);
    await activar(ana, otroAna);
    const anaId = (await idAna()).usuario_id;
    expect((await (await accion({ accion: "quitar-todas", usuario_id: anaId })).json()).cambiadas).toBe(1);
    const segundoAdmin = await crearAutenticador(ORIGIN);
    await activar(admin, segundoAdmin);
    const bloqueo = await (await accion({ accion: "bloquear-todo" })).json();
    expect(bloqueo.cambiadas).toBe(1);
    expect(bloqueo.llaves.filter((l) => l.estado === "activa")).toHaveLength(1);
    expect((await gemini(admin)).status).toBe(200);

    const eventos = (await (await admin.pedir("/api/admin/seguridad")).json()).eventos.map((e) => e.accion);
    expect(eventos).toEqual(expect.arrayContaining(["llave-creada-activa", "llave-aprobada", "llave-renovada", "llave-quitada", "llaves-quitadas", "gasto-bloqueado"]));
  });

  it("LLAVE_GASTO=no la apaga, y sin cuentas no se pide", async () => {
    mockUpstream();
    const env = cuentasEnv({ LLAVE_GASTO: "no" });
    const admin = await crearAdmin(env);
    expect((await gemini(admin)).status).toBe(200);
    const sinCuentas = navegador(makeEnv());
    expect((await gemini(sinCuentas)).status).toBe(200);
  });
});
