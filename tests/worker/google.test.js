// Entrar con Google: solo por invitación, la misma cuenta si el correo ya existe, y sin colarse a mitad del camino.
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../../worker/index.js";
import { decidirEntrada, leerIdToken, problemaIdToken, urlDeGoogle } from "../../worker/dominio/google.js";
import { d1Falso } from "./d1-falso.js";
import { datosGoogle, entrarConGoogle, idTokenFalso } from "./google-falso.js";
import { appRequest, makeCtx, makeEnv, memoryKv, mockUpstream } from "./helpers.js";

afterEach(() => vi.unstubAllGlobals());

const CLAVE = "una-clave-larga-1";
const call = async (request, env) => worker.fetch(request, env, makeCtx());
const cookieDe = (response) => (response.headers.get("Set-Cookie") || "").split(";")[0];
const env = (extra = {}) => makeEnv({ DB: d1Falso(), ...extra });
const pedir = (path, { cookie = "", ...opciones } = {}) => appRequest(path, { ...opciones, headers: { ...(opciones.headers || {}), ...(cookie ? { Cookie: cookie } : {}) } });
const estado = async (e, cookie) => (await call(await pedir("/api/auth/estado", { cookie }), e)).json();

async function adminConClave(e) {
  mockUpstream();
  return cookieDe(await call(await pedir("/api/auth/primer-admin", { method: "POST", body: { email: "belkis@gmail.com", nombre: "Belkis", clave: CLAVE } }), e));
}

describe("reglas (dominio)", () => {
  const base = { clientId: "c", nonce: "n", ahora: 1000 };
  const ok = { iss: "https://accounts.google.com", aud: "c", exp: 2000, nonce: "n", sub: "1", email: "a@gmail.com", email_verified: true };

  it("el id_token debe ser de Google, para la app, vigente, de este intento y con correo verificado", () => {
    expect(problemaIdToken(ok, base)).toBe("");
    expect(problemaIdToken({ ...ok, iss: "https://otro.com" }, base)).toMatch(/no viene de Google/);
    expect(problemaIdToken({ ...ok, aud: "otra-app" }, base)).toMatch(/no es para Contraplano/);
    expect(problemaIdToken({ ...ok, exp: 100 }, base)).toMatch(/venció/);
    expect(problemaIdToken({ ...ok, nonce: "x" }, base)).toMatch(/este intento/);
    expect(problemaIdToken({ ...ok, email_verified: false }, base)).toMatch(/verificado/);
    expect(problemaIdToken(null, base)).not.toBe("");
    expect(leerIdToken(idTokenFalso({ sub: "1", name: "Ñandú" }))).toEqual({ sub: "1", name: "Ñandú" });
    expect(leerIdToken("no-es-jwt")).toBeNull();
  });

  it("decide entrar, unir, crear por invitación, crear la primera admin o rechazar", () => {
    const activa = { id: "u1", activo: 1, google_sub: null };
    const caso = (c) => decidirEntrada({ porGoogle: null, porEmail: null, invitacion: null, hayUsuarios: true, puedeSerPrimeraAdmin: false, sub: "g1", ...c });
    expect(caso({ porGoogle: { ...activa, google_sub: "g1" } }).accion).toBe("entrar");
    expect(caso({ porEmail: activa }).accion).toBe("vincular");
    expect(caso({ porEmail: { ...activa, google_sub: "otro" } })).toEqual({ accion: "rechazar", motivo: "otra-google" });
    expect(caso({ porEmail: { ...activa, activo: 0 } })).toEqual({ accion: "rechazar", motivo: "desactivada" });
    expect(caso({ invitacion: {} }).accion).toBe("crear-invitada");
    expect(caso({ hayUsuarios: false, puedeSerPrimeraAdmin: true }).accion).toBe("crear-admin");
    expect(caso({ hayUsuarios: false })).toEqual({ accion: "rechazar", motivo: "sin-permiso" });
    expect(caso({})).toEqual({ accion: "rechazar", motivo: "sin-invitacion" });
  });

  it("la ida a Google pide solo nombre, correo y foto, con PKCE y elección de cuenta", () => {
    const url = new URL(urlDeGoogle({ clientId: "c", redirectUri: "https://x/vuelta", state: "s", nonce: "n", challenge: "r" }));
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("prompt")).toBe("select_account");
  });
});

describe("entrar con Google en la nube", () => {
  it("la primera vez, la dueña (pasó por Access) crea la cuenta de administradora con Google y hereda Drive", async () => {
    const e = env({ CONTRAPLANO: memoryKv({ "google:refresh": "rt" }) });
    const { cookie, destino, llamadas } = await entrarConGoogle(e, { email: "Belkis@Gmail.com", sub: "g-belkis", name: "Belkis" });
    expect(destino).toBe("https://contraplano.example.workers.dev/");
    const yo = (await estado(e, cookie)).usuario;
    expect(yo).toMatchObject({ email: "belkis@gmail.com", nombre: "Belkis", rol: "admin", google: true, clave: false });
    expect(e.CONTRAPLANO.data.get("google:refresh:" + yo.id)).toBe("rt");
    const pedido = new URLSearchParams(llamadas[0].body);
    expect(pedido.get("code_verifier")).toMatch(/^[A-Za-z0-9_-]{43,}$/);
    expect(pedido.get("client_secret")).toBe("secreto-google-123");
  });

  it("solo con invitación: sin ella no se crea nada; con ella entra con su límite", async () => {
    const e = env();
    const admin = await adminConClave(e);
    const sin = await entrarConGoogle(e);
    expect(sin.cookie).toBe("");
    expect(sin.destino).toMatch(/\?google=sin-invitacion$/);
    mockUpstream();
    await call(await pedir("/api/admin/invitar", { method: "POST", cookie: admin, body: { email: "ana@gmail.com" } }), e);
    const con = await entrarConGoogle(e);
    expect((await estado(e, con.cookie)).usuario).toMatchObject({ email: "ana@gmail.com", nombre: "Ana", rol: "usuario", limite_usd: 10, google: true });
    // La invitación quedó usada: el enlace ya no sirve.
    const otra = await entrarConGoogle(e, { sub: "g-otra", email: "ana@gmail.com" });
    expect(otra.destino).toMatch(/google=otra-google/);
  });

  it("si el correo ya tenía cuenta con contraseña, Google se une a la misma cuenta", async () => {
    const e = env();
    const admin = await adminConClave(e);
    const antes = (await estado(e, admin)).usuario;
    const { cookie } = await entrarConGoogle(e, { email: "belkis@gmail.com", sub: "g-belkis" });
    const despues = (await estado(e, cookie)).usuario;
    expect(despues.id).toBe(antes.id);
    expect(despues).toMatchObject({ google: true, clave: true });
  });

  it("una cuenta desactivada no entra", async () => {
    const e = env();
    const admin = await adminConClave(e);
    mockUpstream();
    await call(await pedir("/api/admin/invitar", { method: "POST", cookie: admin, body: { email: "ana@gmail.com" } }), e);
    const { cookie } = await entrarConGoogle(e);
    const id = (await estado(e, cookie)).usuario.id;
    mockUpstream();
    await call(await pedir("/api/admin/usuario", { method: "POST", cookie: admin, body: { usuario_id: id, activo: false } }), e);
    expect((await entrarConGoogle(e)).destino).toMatch(/google=desactivada/);
    expect((await estado(e, cookie)).usuario).toBeNull();
  });

  it("no se puede colar a mitad del camino: otro state, otro nonce, otra app o un código rechazado", async () => {
    const e = env();
    await adminConClave(e);
    expect((await entrarConGoogle(e, {}, { cambiar: (d) => ({ ...d, nonce: "otro" }) })).destino).toMatch(/google=fallo/);
    expect((await entrarConGoogle(e, {}, { cambiar: (d) => ({ ...d, aud: "otra-app" }) })).destino).toMatch(/google=fallo/);
    expect((await entrarConGoogle(e, {}, { tokenOk: false })).destino).toMatch(/google=fallo/);
    const sinIntento = await call(await appRequest("/api/auth/google/vuelta?code=c&state=s", { headers: { "X-Contraplano": "" }, origin: null }), e);
    expect(sinIntento.headers.get("Location")).toMatch(/google=fallo/);
    const cancelado = await call(await appRequest("/api/auth/google/vuelta?error=access_denied", { headers: { "X-Contraplano": "" }, origin: null }), e);
    expect(cancelado.headers.get("Location")).toMatch(/google=cancelado/);
  });

  it("sin Access no se puede ni empezar", async () => {
    const e = env();
    const r = await call(await appRequest("/api/auth/google", { headers: { "X-Contraplano": "" }, origin: null, token: null }), e);
    expect(r.status).toBe(401);
  });

  it("con Google, las personas comunes no usan contraseña; la administradora sí, de respaldo", async () => {
    const e = env();
    const admin = await adminConClave(e);
    mockUpstream();
    const { enlace } = await (await call(await pedir("/api/admin/invitar", { method: "POST", cookie: admin, body: { email: "ana@gmail.com" } }), e)).json();
    const token = new URL(enlace).searchParams.get("enlace");
    expect(await (await call(await pedir("/api/auth/enlace?token=" + token), e)).json()).toMatchObject({ google: true, clave: false });
    const conClave = await call(await pedir("/api/auth/enlace", { method: "POST", body: { token, clave: CLAVE } }), e);
    expect(conClave.status).toBe(403);
    expect((await conClave.json()).error.code).toBe("solo-google");
    const entrar = await call(await pedir("/api/auth/entrar", { method: "POST", body: { email: "belkis@gmail.com", clave: CLAVE } }), e);
    expect(entrar.status).toBe(200);
  });

  it("la administradora que entró con Google puede crear una contraseña de respaldo sin «actual»", async () => {
    const e = env();
    const { cookie } = await entrarConGoogle(e, { email: "belkis@gmail.com", sub: "g-belkis" });
    mockUpstream();
    const r = await call(await pedir("/api/auth/clave", { method: "POST", cookie, body: { nueva: CLAVE } }), e);
    expect(r.status).toBe(200);
    const nueva = cookieDe(r);
    expect((await estado(e, nueva)).usuario.clave).toBe(true);
    expect(datosGoogle(e, "n").aud).toBe(e.GOOGLE_CLIENT_ID);
  });
});
