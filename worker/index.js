// Contraplano · intermediario para las claves API guardadas como secretos en Cloudflare.
// Las claves nunca llegan al navegador: este Worker las añade a cada llamada.
// Solo responde a peticiones que llegan con una sesión válida de Cloudflare Access.

const UPSTREAMS = {
  gemini: {
    origin: "https://generativelanguage.googleapis.com",
    method: "POST",
    path: /^\/v1beta\/models\/[A-Za-z0-9._-]+:generateContent$/,
    secret: env => env.GEMINI_API_KEY,
    auth: (headers, key) => headers.set("x-goog-api-key", key),
  },
  claude: {
    origin: "https://api.anthropic.com",
    method: "POST",
    path: /^\/v1\/messages$/,
    secret: env => env.ANTHROPIC_API_KEY,
    auth: (headers, key) => headers.set("x-api-key", key),
    pass: ["anthropic-version", "anthropic-beta"],
  },
  openai: {
    origin: "https://api.openai.com",
    method: "POST",
    path: /^\/v1\/responses$/,
    secret: env => env.OPENAI_API_KEY,
    auth: (headers, key) => headers.set("Authorization", "Bearer " + key),
  },
  youtube: {
    origin: "https://www.googleapis.com",
    method: "GET",
    path: /^\/youtube\/v3\/videos$/,
    secret: env => env.YOUTUBE_API_KEY || env.GEMINI_API_KEY,
    auth: (headers, key) => headers.set("x-goog-api-key", key),
  },
};

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

// ---------- Cloudflare Access ----------
let certCache = { team: "", keys: null, at: 0 };

const b64url = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4)), c => c.charCodeAt(0));

function accessTeam(env) {
  const team = String(env.ACCESS_TEAM || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!team) return "";
  return team.includes(".") ? team : team + ".cloudflareaccess.com";
}

async function accessKeys(team) {
  if (certCache.team === team && certCache.keys && Date.now() - certCache.at < 3600000) return certCache.keys;
  const response = await fetch("https://" + team + "/cdn-cgi/access/certs");
  if (!response.ok) throw new Error("certs");
  const { keys = [] } = await response.json();
  certCache = { team, keys, at: Date.now() };
  return keys;
}

async function verifyAccess(request, env, ctx) {
  // Con "Proteger este Worker con Access", Cloudflare ya validó la sesión y la entrega en ctx.access.
  if (ctx?.access?.aud) return "";
  // Si Access está configurado como aplicación aparte, se valida el token con el secreto ACCESS_TEAM.
  const team = accessTeam(env);
  if (!team) return "Activa Cloudflare Access en este Worker para usar las claves guardadas.";
  const token = request.headers.get("Cf-Access-Jwt-Assertion") || "";
  const parts = token.split(".");
  if (parts.length !== 3) return "Falta la sesión de Cloudflare Access.";
  try {
    const header = JSON.parse(new TextDecoder().decode(b64url(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(b64url(parts[1])));
    if (header.alg !== "RS256") return "Sesión de Access no válida.";
    if (claims.iss !== "https://" + team) return "La sesión de Access es de otro equipo.";
    const now = Math.floor(Date.now() / 1000);
    if (!claims.exp || claims.exp < now - 30) return "La sesión de Access expiró. Recarga la página.";
    let keys = await accessKeys(team);
    let jwk = keys.find(key => key.kid === header.kid);
    if (!jwk) {
      certCache.at = 0;
      keys = await accessKeys(team);
      jwk = keys.find(key => key.kid === header.kid);
    }
    if (!jwk) return "Sesión de Access no válida.";
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
    return ok ? "" : "Sesión de Access no válida.";
  } catch {
    return "No se pudo comprobar la sesión de Access.";
  }
}

// ---------- Rutas ----------
async function handleApi(request, env, ctx, url) {
  // Solo la propia app (mismo origen) puede usar el intermediario.
  const origin = request.headers.get("Origin");
  if ((origin && origin !== url.origin) || request.headers.get("X-Contraplano") !== "1") {
    return json({ error: { message: "Origen no permitido." } }, 403);
  }
  const denied = await verifyAccess(request, env, ctx);
  if (denied) return json({ error: { message: denied } }, 401);

  if (url.pathname === "/api/keys") {
    return json(Object.fromEntries(Object.entries(UPSTREAMS).map(([name, upstream]) => [name, Boolean(upstream.secret(env))])));
  }

  const match = url.pathname.match(/^\/api\/ai\/(gemini|claude|openai|youtube)(\/.*)$/);
  const upstream = match && UPSTREAMS[match[1]];
  if (!upstream || !upstream.path.test(match[2])) return json({ error: { message: "Ruta no permitida." } }, 404);
  if (request.method !== upstream.method) return json({ error: { message: "Método no permitido." } }, 405);
  const key = upstream.secret(env);
  if (!key) return json({ error: { message: "No hay una clave guardada en la nube para " + match[1] + "." } }, 412);

  const target = new URL(upstream.origin + match[2]);
  for (const [name, value] of url.searchParams) if (name !== "key") target.searchParams.append(name, value);
  const headers = new Headers();
  if (request.headers.get("Content-Type")) headers.set("Content-Type", request.headers.get("Content-Type"));
  for (const name of upstream.pass || []) if (request.headers.get(name)) headers.set(name, request.headers.get(name));
  upstream.auth(headers, key);

  const response = await fetch(target, {
    method: upstream.method,
    headers,
    body: upstream.method === "GET" ? undefined : request.body,
  });
  const out = new Headers({ "Content-Type": response.headers.get("Content-Type") || "application/json", "Cache-Control": "no-store" });
  return new Response(response.body, { status: response.status, headers: out });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env, ctx, url);
      } catch {
        return json({ error: { message: "El intermediario no pudo completar la llamada." } }, 502);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
