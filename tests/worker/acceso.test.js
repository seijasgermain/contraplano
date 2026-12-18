// Caracterización: quién puede usar el intermediario hoy (Cloudflare Access + misma app).
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../../worker/index.js";
import { AUD, ORIGIN, accessJwt, appRequest, expectNoSecrets, makeCtx, makeEnv, mockUpstream } from "./helpers.js";

afterEach(() => vi.unstubAllGlobals());

const call = async (request, env = makeEnv()) => worker.fetch(request, env, makeCtx());

describe("archivos de la app", () => {
  it("todo lo que no es /api/ lo sirven los archivos estáticos", async () => {
    const env = makeEnv();
    const response = await call(new Request(ORIGIN + "/"), env);
    expect(env.ASSETS.fetch).toHaveBeenCalledOnce();
    expect(await response.text()).toContain("app");
  });
});

describe("Cloudflare Access", () => {
  it("sin sesión de Access responde 401 y no revela claves", async () => {
    mockUpstream();
    const response = await call(await appRequest("/api/keys", { token: null }));
    expect(response.status).toBe(401);
    const text = await response.text();
    expect(text).toContain("Access");
    expectNoSecrets(text);
  });

  it("con sesión válida dice qué claves hay, solo como sí/no", async () => {
    mockUpstream();
    const response = await call(await appRequest("/api/keys"), makeEnv({ GETSONGBPM_API_KEY: "" }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ gemini: true, claude: true, openai: true, youtube: true, getsongbpm: false, deezer: true, elevenlabs: true, wavespeed: true, sand: true });
  });

  it("acepta la sesión desde la cookie CF_Authorization", async () => {
    mockUpstream();
    const jwt = await accessJwt();
    const request = await appRequest("/api/keys", { token: null, headers: { Cookie: "otra=1; CF_Authorization=" + jwt } });
    expect((await call(request)).status).toBe(200);
  });

  it("rechaza una sesión vencida", async () => {
    mockUpstream();
    const token = await accessJwt({ exp: Math.floor(Date.now() / 1000) - 120 });
    const response = await call(await appRequest("/api/keys", { token }));
    expect(response.status).toBe(401);
    expect((await response.json()).error.message).toMatch(/expiró/);
  });

  it("rechaza una sesión de otro equipo de Access", async () => {
    mockUpstream();
    const token = await accessJwt({ iss: "https://otro.cloudflareaccess.com" });
    const response = await call(await appRequest("/api/keys", { token }));
    expect(response.status).toBe(401);
    expect((await response.json()).error.message).toMatch(/otro equipo/);
  });

  it("rechaza una firma alterada", async () => {
    mockUpstream();
    const jwt = await accessJwt();
    const cut = jwt.lastIndexOf(".") + 10;
    const token = jwt.slice(0, cut) + (jwt[cut] === "A" ? "B" : "A") + jwt.slice(cut + 1);
    expect((await call(await appRequest("/api/keys", { token }))).status).toBe(401);
  });

  it("sin ACCESS_TEAM fija el primer equipo y aplicación que pasan por Access", async () => {
    mockUpstream();
    const env = makeEnv({ ACCESS_TEAM: "" });
    expect((await call(await appRequest("/api/keys"), env)).status).toBe(200);
    expect(JSON.parse(env.CONTRAPLANO.data.get("access:pin"))).toEqual({ iss: "https://prueba.cloudflareaccess.com", aud: AUD });
    const otherApp = await accessJwt({ aud: ["otra-app"] });
    const response = await call(await appRequest("/api/keys", { token: otherApp }), env);
    expect(response.status).toBe(401);
    expect((await response.json()).error.message).toMatch(/otra aplicación/);
  });
});

describe("solo la propia app", () => {
  it("rechaza otro origen", async () => {
    mockUpstream();
    const response = await call(await appRequest("/api/keys", { origin: "https://malo.example" }));
    expect(response.status).toBe(403);
  });

  it("rechaza llamadas sin el encabezado X-Contraplano", async () => {
    mockUpstream();
    const request = await appRequest("/api/keys");
    const headers = new Headers(request.headers);
    headers.delete("X-Contraplano");
    expect((await call(new Request(request.url, { headers }))).status).toBe(403);
  });
});

describe("/api/estado", () => {
  it("muestra el diagnóstico sin valores secretos", async () => {
    mockUpstream();
    const response = await call(await appRequest("/api/estado"));
    const text = await response.text();
    expectNoSecrets(text);
    const body = JSON.parse(text);
    expect(body.acceso).toBe("ok");
    expect(body.claves.gemini).toBe(true);
    expect(body.drive).toEqual({ configurado: true });
  });

  it("sin sesión no muestra qué claves hay", async () => {
    mockUpstream();
    const body = await (await call(await appRequest("/api/estado", { token: null }))).json();
    expect(body.acceso).not.toBe("ok");
    expect(body.claves).toBeNull();
  });
});
