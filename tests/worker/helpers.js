// Utilidades para probar worker/index.js sin red: Access, KV y servicios externos falsos.
import { vi } from "vitest";

export const TEAM = "prueba.cloudflareaccess.com";
export const ORIGIN = "https://contraplano.example.workers.dev";
export const AUD = "aud-de-prueba";
export const SECRETS = {
  GEMINI_API_KEY: "secreto-gemini-123",
  ANTHROPIC_API_KEY: "secreto-claude-123",
  OPENAI_API_KEY: "secreto-openai-123",
  YOUTUBE_API_KEY: "secreto-youtube-123",
  ELEVENLABS_API_KEY: "secreto-eleven-123",
  WAVESPEED_API_KEY: "secreto-wave-123",
  SAND_API_KEY: "secreto-sand-123",
  GOOGLE_CLIENT_SECRET: "secreto-google-123",
};

const b64url = (bytes) => Buffer.from(bytes).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const encodeJson = (value) => b64url(new TextEncoder().encode(JSON.stringify(value)));

let keyPair;
let publicJwk;
export async function accessKeys() {
  if (!keyPair) {
    keyPair = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    publicJwk = { ...(await crypto.subtle.exportKey("jwk", keyPair.publicKey)), kid: "llave-1", alg: "RS256" };
  }
  return { keyPair, publicJwk };
}

// Firma un token como lo haría Cloudflare Access.
export async function accessJwt(claims = {}) {
  const { keyPair: pair } = await accessKeys();
  const header = encodeJson({ alg: "RS256", kid: "llave-1", typ: "JWT" });
  const body = encodeJson({ iss: "https://" + TEAM, aud: [AUD], exp: Math.floor(Date.now() / 1000) + 3600, email: "belkis@example.com", ...claims });
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(header + "." + body));
  return header + "." + body + "." + b64url(new Uint8Array(signature));
}

export function memoryKv(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get: vi.fn(async (key) => (data.has(key) ? data.get(key) : null)),
    put: vi.fn(async (key, value) => { data.set(key, String(value)); }),
    delete: vi.fn(async (key) => { data.delete(key); }),
  };
}

export function makeEnv(overrides = {}) {
  return {
    ...SECRETS,
    ACCESS_TEAM: TEAM,
    GOOGLE_CLIENT_ID: "cliente-de-prueba.apps.googleusercontent.com",
    CONTRAPLANO: memoryKv(),
    ASSETS: { fetch: vi.fn(async () => new Response("<!doctype html>app", { headers: { "Content-Type": "text/html" } })) },
    ...overrides,
  };
}

export function makeCtx() {
  const pending = [];
  return { pending, waitUntil: (promise) => pending.push(promise) };
}

// Reemplaza fetch global: los certificados de Access se responden solos; el resto pasa por `handler`.
export function mockUpstream(handler = () => new Response("{}", { headers: { "Content-Type": "application/json" } })) {
  const calls = [];
  const fake = vi.fn(async (input, init = {}) => {
    // En Node, un Request con cuerpo en stream exige "duplex"; aquí solo hacen falta URL, método y encabezados.
    const request = input instanceof Request ? input : { url: String(input), method: (init.method || "GET").toUpperCase(), headers: new Headers(init.headers || {}) };
    if (request.url === "https://" + TEAM + "/cdn-cgi/access/certs") {
      const { publicJwk: jwk } = await accessKeys();
      return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "Content-Type": "application/json" } });
    }
    const body = init.body === undefined || init.body === null ? "" : typeof init.body === "string" ? init.body : init.body instanceof URLSearchParams ? init.body.toString() : await new Response(init.body).text();
    const call = { url: request.url, method: request.method, headers: request.headers, body };
    calls.push(call);
    return handler(call);
  });
  vi.stubGlobal("fetch", fake);
  return { calls, fake };
}

// Petición de la app con sesión válida de Access (o sin ella si token === null).
export async function appRequest(path, { method = "GET", body, headers = {}, token, origin = ORIGIN } = {}) {
  const jwt = token === undefined ? await accessJwt() : token;
  const all = new Headers({ "X-Contraplano": "1", ...headers });
  if (origin) all.set("Origin", origin);
  if (jwt) all.set("Cf-Access-Jwt-Assertion", jwt);
  if (body !== undefined && !all.has("Content-Type")) all.set("Content-Type", "application/json");
  return new Request(ORIGIN + path, { method, headers: all, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
}

export function sse(events) {
  return new Response(events.map((event) => "data: " + (typeof event === "string" ? event : JSON.stringify(event)) + "\n\n").join(""), {
    headers: { "Content-Type": "text/event-stream" },
  });
}

export const jsonResponse = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json", ...headers } });

export function expectNoSecrets(text) {
  for (const value of Object.values(SECRETS)) if (text.includes(value)) throw new Error("La respuesta contiene un secreto: " + value.slice(0, 12));
}
