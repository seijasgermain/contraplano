// Caracterización: conexión única con Google Drive (el permiso largo vive en KV, nunca en el navegador).
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../../worker/index.js";
import { ORIGIN, SECRETS, appRequest, expectNoSecrets, jsonResponse, makeCtx, makeEnv, memoryKv, mockUpstream } from "./helpers.js";

afterEach(() => vi.unstubAllGlobals());

const call = async (request, env = makeEnv()) => worker.fetch(request, env, makeCtx());

describe("Drive", () => {
  it("sin sesión de Access no deja conectar", async () => {
    mockUpstream();
    const response = await call(await appRequest("/api/drive/connect", { token: null }));
    expect(response.status).toBe(401);
    expect(response.headers.get("Content-Type")).toContain("text/html");
  });

  it("estado: configurado y conectado según KV", async () => {
    mockUpstream();
    const env = makeEnv();
    expect(await (await call(await appRequest("/api/drive/status"), env)).json()).toEqual({ configured: true, connected: false });
    env.CONTRAPLANO.data.set("google:refresh", "rt-1");
    expect(await (await call(await appRequest("/api/drive/status"), env)).json()).toEqual({ configured: true, connected: true });
    expect(await (await call(await appRequest("/api/drive/status"), makeEnv({ GOOGLE_CLIENT_SECRET: "" }))).json()).toEqual({ configured: false, connected: false });
  });

  it("conectar manda a Google con permiso drive.file y una cookie de estado", async () => {
    mockUpstream();
    const response = await call(await appRequest("/api/drive/connect"));
    expect(response.status).toBe(302);
    const target = new URL(response.headers.get("Location"));
    expect(target.origin).toBe("https://accounts.google.com");
    expect(target.searchParams.get("scope")).toBe("https://www.googleapis.com/auth/drive.file");
    expect(target.searchParams.get("access_type")).toBe("offline");
    expect(target.searchParams.get("redirect_uri")).toBe(ORIGIN + "/api/drive/callback");
    const state = target.searchParams.get("state");
    expect(response.headers.get("Set-Cookie")).toContain("cp_drive_state=" + state);
    expect(response.headers.get("Set-Cookie")).toContain("HttpOnly");
  });

  it("la vuelta de Google con estado distinto no guarda nada", async () => {
    mockUpstream();
    const env = makeEnv();
    const response = await call(await appRequest("/api/drive/callback?code=c&state=otro", { headers: { Cookie: "cp_drive_state=bueno" } }), env);
    expect(response.status).toBe(400);
    expect(env.CONTRAPLANO.put).not.toHaveBeenCalledWith("google:refresh", expect.anything());
  });

  it("la vuelta de Google guarda el permiso largo y vuelve a la app", async () => {
    const { calls } = mockUpstream(() => jsonResponse({ access_token: "at", refresh_token: "rt-nuevo" }));
    const env = makeEnv();
    const response = await call(await appRequest("/api/drive/callback?code=c&state=s1", { headers: { Cookie: "cp_drive_state=s1" } }), env);
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe(ORIGIN + "/?drive=conectado");
    expect(env.CONTRAPLANO.data.get("google:refresh")).toBe("rt-nuevo");
    expect(calls[0].body).toContain("client_secret=" + SECRETS.GOOGLE_CLIENT_SECRET);
  });

  it("si la persona cancela en Google, vuelve con drive=cancelado", async () => {
    mockUpstream();
    const response = await call(await appRequest("/api/drive/callback?error=access_denied"));
    expect(response.headers.get("Location")).toBe(ORIGIN + "/?drive=cancelado");
  });

  it("token: entrega solo un acceso de 1 hora, nunca el permiso largo", async () => {
    mockUpstream(() => jsonResponse({ access_token: "at-1h", expires_in: 3599 }));
    const env = makeEnv({ CONTRAPLANO: memoryKv({ "google:refresh": "rt-secreto" }) });
    const response = await call(await appRequest("/api/drive/token", { method: "POST" }), env);
    const text = await response.text();
    expect(JSON.parse(text)).toEqual({ access_token: "at-1h", expires_in: 3599 });
    expect(text).not.toContain("rt-secreto");
    expectNoSecrets(text);
  });

  it("token: sin conexión da 409", async () => {
    mockUpstream();
    expect((await call(await appRequest("/api/drive/token", { method: "POST" }))).status).toBe(409);
  });

  it("token: si Google revocó el permiso, lo borra y pide reconectar", async () => {
    mockUpstream(() => jsonResponse({ error: "invalid_grant" }, 400));
    const env = makeEnv({ CONTRAPLANO: memoryKv({ "google:refresh": "rt-viejo" }) });
    const response = await call(await appRequest("/api/drive/token", { method: "POST" }), env);
    expect(response.status).toBe(409);
    expect(env.CONTRAPLANO.data.has("google:refresh")).toBe(false);
  });

  it("desconectar revoca en Google y borra el permiso", async () => {
    const { calls } = mockUpstream(() => new Response(""));
    const env = makeEnv({ CONTRAPLANO: memoryKv({ "google:refresh": "rt-1" }) });
    expect(await (await call(await appRequest("/api/drive/disconnect", { method: "POST" }), env)).json()).toEqual({ connected: false });
    expect(calls[0].url).toBe("https://oauth2.googleapis.com/revoke");
    expect(env.CONTRAPLANO.data.has("google:refresh")).toBe(false);
  });

  it("estado y token solo desde la propia app", async () => {
    mockUpstream();
    expect((await call(await appRequest("/api/drive/status", { origin: "https://malo.example" }))).status).toBe(403);
  });
});
