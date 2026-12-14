// Un "navegador" de prueba para la nube: guarda sus cookies (sesión y permiso de gasto) y usa el autenticador falso.
import { expect } from "vitest";
import worker from "../../worker/index.js";
import { d1Falso } from "./d1-falso.js";
import { appRequest, makeCtx, makeEnv } from "./helpers.js";

export const CLAVE = "una-clave-larga-1";
export const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36";
export const call = async (request, env) => worker.fetch(request, env, makeCtx());
export const cuentasEnv = (extra = {}) => makeEnv({ DB: d1Falso(), GOOGLE_CLIENT_SECRET: "", ...extra });

// Un "navegador": guarda sus cookies (sesión y permiso de gasto) como lo haría el de verdad.
export function navegador(env) {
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

export async function crearAdmin(env) {
  const nav = navegador(env);
  expect((await nav.pedir("/api/auth/primer-admin", { method: "POST", body: { email: "belkis@example.com", nombre: "Belkis", clave: CLAVE } })).status).toBe(200);
  return nav;
}

export async function invitada(env, admin, email = "ana@example.com") {
  const datos = await (await admin.pedir("/api/admin/invitar", { method: "POST", body: { email } })).json();
  const nav = navegador(env);
  const token = new URL(datos.enlace).searchParams.get("enlace");
  expect((await nav.pedir("/api/auth/enlace", { method: "POST", body: { token, clave: CLAVE } })).status).toBe(200);
  return nav;
}

export async function activar(nav, autenticador) {
  const opciones = await (await nav.pedir("/api/auth/llave/registro-opciones", { method: "POST", body: {} })).json();
  return (await nav.pedir("/api/auth/llave/registro", { method: "POST", body: { respuesta: await autenticador.registrar(opciones) } })).json();
}

export async function huella(nav, autenticador) {
  const opciones = await (await nav.pedir("/api/auth/llave/firma-opciones", { method: "POST", body: {} })).json();
  return nav.pedir("/api/auth/llave/firma", { method: "POST", body: { respuesta: await autenticador.firmar(opciones) } });
}

