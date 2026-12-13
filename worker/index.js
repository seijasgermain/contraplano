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
    path: /^\/youtube\/v3\/(?:videos|search)$/,
    secret: env => env.YOUTUBE_API_KEY || env.GEMINI_API_KEY,
    auth: (headers, key) => headers.set("x-goog-api-key", key),
  },
  // GetSongBPM: canciones reales por tempo (gratis; la app enlaza a GetSongBPM.com como exige su API).
  getsongbpm: {
    origin: "https://api.getsongbpm.com",
    method: "GET",
    path: /^\/tempo\/$/,
    secret: env => env.GETSONGBPM_API_KEY,
    auth: (headers, key) => headers.set("X-API-KEY", key),
  },
  // Deezer: catálogo público con BPM por canción (sin clave). El navegador no puede llamarlo directo (sin CORS).
  deezer: {
    origin: "https://api.deezer.com",
    routes: [
      ["GET", /^\/search\/track$/],
      ["GET", /^\/track\/\d{1,15}$/],
      ["GET", /^\/chart\/\d{1,6}\/tracks$/],
      ["GET", /^\/preview\/\d{1,15}$/],
    ],
    secret: () => "public",
    auth: () => {},
  },
  // ElevenLabs: voces, narración, efectos, música y saldo de créditos.
  elevenlabs: {
    origin: "https://api.elevenlabs.io",
    routes: [
      ["GET", /^\/v2\/voices$/],
      ["GET", /^\/v1\/user\/subscription$/],
      ["POST", /^\/v1\/text-to-speech\/[A-Za-z0-9]{8,40}$/],
      ["POST", /^\/v1\/sound-generation$/],
      ["POST", /^\/v1\/music$/],
    ],
    secret: env => env.ELEVENLABS_API_KEY,
    auth: (headers, key) => headers.set("xi-api-key", key),
    expose: ["character-cost", "request-id"],
  },
  // WaveSpeed: imágenes, videos y lipsync por corte (modelos permitidos), resultado, subida de referencias y saldo.
  wavespeed: {
    origin: "https://api.wavespeed.ai",
    routes: [
      ["GET", /^\/api\/v3\/balance$/],
      ["POST", /^\/api\/v3\/(?:google\/nano-banana-2\.1\/(?:text-to-image|edit)|google\/nano-banana-pro\/(?:text-to-image|edit)|bytedance\/seedream-v5\.0-pro(?:\/edit)?|black-forest-labs\/flux-3\/text-to-image|kwaivgi\/kling-v4\.0\/image-to-video|bytedance\/seedance-2\.5-flash\/image-to-video|sand-ai\/magi-2\/image-to-video|sync\/lipsync-3(?:\/avatar)?|sync\/lipsync-2-pro|kwaivgi\/kling-lipsync\/audio-to-video|wavespeed-ai\/infinitetalk(?:\/video-to-video)?|bytedance\/seedance-2\.5\/talking-avatar)$/],
      ["GET", /^\/api\/v3\/predictions\/[A-Za-z0-9_-]{6,100}\/result$/],
      ["POST", /^\/api\/v3\/media\/upload\/binary$/],
      ["GET", /^\/media\/[A-Za-z0-9_-]{6,100}\/\d$/],
    ],
    secret: env => env.WAVESPEED_API_KEY,
    auth: (headers, key) => headers.set("Authorization", "Bearer " + key),
  },
};

// Muestra de 30 s de una canción de Deezer, para medir su tempo en el navegador. La URL sale de la ficha
// de la canción en Deezer y solo se aceptan sus servidores de audio, así que no sirve como proxy abierto.
async function deezerPreview(path) {
  const id = path.split("/")[2];
  const track = await fetch("https://api.deezer.com/track/" + id).then(response => response.ok ? response.json() : null).catch(() => null);
  let target;
  try { target = new URL(track?.preview || ""); } catch { target = null; }
  if (!target || target.protocol !== "https:" || !/(?:^|\.)dzcdn\.net$/.test(target.hostname)) return json({ error: { message: "Esa canción no tiene muestra de audio en Deezer." } }, 404);
  const audio = await fetch(target);
  if (!audio.ok) return json({ error: { message: "Deezer no entregó la muestra de audio." } }, 502);
  return new Response(audio.body, { headers: { "Content-Type": audio.headers.get("Content-Type") || "audio/mpeg", "Cache-Control": "no-store" } });
}

// Descarga el archivo generado por WaveSpeed (imagen o video) a partir del id de la predicción:
// la URL sale de la propia respuesta de WaveSpeed, así que esto no sirve como proxy abierto.
async function wavespeedMedia(path, key) {
  const [, , id, n] = path.split("/");
  const result = await fetch("https://api.wavespeed.ai/api/v3/predictions/" + id + "/result", { headers: { Authorization: "Bearer " + key } });
  if (!result.ok) return new Response(result.body, { status: result.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const data = (await result.json().catch(() => null))?.data;
  const target = data?.status === "completed" ? data.outputs?.[Number(n)] : "";
  if (typeof target !== "string" || !/^https:\/\/[^/?#\s]+\//.test(target)) return json({ error: { message: "Ese resultado todavía no tiene un archivo." } }, 404);
  const file = await fetch(target);
  const type = (file.headers.get("Content-Type") || "").split(";")[0].trim();
  const guessed = /\.png(?:$|\?)/i.test(target) ? "image/png" : /\.jpe?g(?:$|\?)/i.test(target) ? "image/jpeg" : /\.webp(?:$|\?)/i.test(target) ? "image/webp" : /\.mp4(?:$|\?)/i.test(target) ? "video/mp4" : "";
  const mime = /^(?:image|video)\//.test(type) ? type : guessed;
  if (!file.ok || !mime) return json({ error: { message: "No se pudo descargar el archivo generado." } }, 502);
  return new Response(file.body, { status: 200, headers: { "Content-Type": mime, "Cache-Control": "no-store" } });
}

const routeMethod = (upstream, path) => upstream.routes ? upstream.routes.find(([, pattern]) => pattern.test(path))?.[0] :
  upstream.path.test(path) ? upstream.method : "";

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

const ACCESS_PIN = "access:pin";
const TEAM_ISS = /^https:\/\/([a-z0-9-]+\.cloudflareaccess\.com)$/;

function accessToken(request) {
  const header = request.headers.get("Cf-Access-Jwt-Assertion");
  if (header) return header;
  const match = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)CF_Authorization=([^;]+)/);
  return match ? match[1] : "";
}

async function verifyAccess(request, env, ctx) {
  // Sin recursos estáticos, Cloudflare entrega la sesión ya validada en ctx.access.
  if (ctx?.access?.aud) return "";
  // Con recursos estáticos (nuestro caso) ctx.access no llega: se valida el token de Access.
  const token = accessToken(request);
  const parts = token.split(".");
  if (parts.length !== 3) return "Activa Cloudflare Access en este Worker para usar las claves guardadas.";
  try {
    const header = JSON.parse(new TextDecoder().decode(b64url(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(b64url(parts[1])));
    if (header.alg !== "RS256") return "Sesión de Access no válida.";
    const now = Math.floor(Date.now() / 1000);
    if (!claims.exp || claims.exp < now - 30) return "La sesión de Access expiró. Recarga la página.";
    const aud = [].concat(claims.aud || []).map(String);
    // El equipo esperado: ACCESS_TEAM si existe; si no, el primero que pasó por Access (queda fijado en KV).
    const fixed = accessTeam(env);
    const pinned = !fixed && env.CONTRAPLANO ? JSON.parse(await env.CONTRAPLANO.get(ACCESS_PIN) || "null") : null;
    const team = fixed || (pinned?.iss ? pinned.iss.replace("https://", "") : (String(claims.iss || "").match(TEAM_ISS) || [])[1]);
    if (!team) return "Sesión de Access no válida.";
    if (claims.iss !== "https://" + team) return "La sesión de Access es de otro equipo.";
    if (pinned?.aud && !aud.includes(pinned.aud)) return "La sesión de Access es de otra aplicación.";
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
    if (!ok) return "Sesión de Access no válida.";
    if (!fixed && !pinned && env.CONTRAPLANO && aud[0]) await env.CONTRAPLANO.put(ACCESS_PIN, JSON.stringify({ iss: claims.iss, aud: aud[0] }));
    return "";
  } catch {
    return "No se pudo comprobar la sesión de Access.";
  }
}

// ---------- Google Drive: conexión única ----------
// El permiso de larga duración (refresh token) queda guardado en KV y nunca llega al navegador.
// El navegador solo recibe accesos de 1 hora para guardar en Drive.
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const REFRESH_KEY = "google:refresh";

const driveReady = (env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.CONTRAPLANO);
const redirectUri = (url) => url.origin + "/api/drive/callback";
const html = (body, status = 200) => new Response("<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><title>Contraplano</title><body style='font:16px system-ui;background:#111115;color:#eee;padding:24px'>" + body, {
  status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
});

function cookie(request, name) {
  const match = (request.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return match ? match[1] : "";
}

async function googleToken(env, params) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, ...params }),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, data };
}

async function handleDrive(request, env, url) {
  const route = url.pathname.slice("/api/drive/".length);
  if (route === "connect" && request.method === "GET") {
    if (!driveReady(env)) return html("<p>Falta configurar GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET o el almacenamiento. Revisa el README.</p>", 412);
    const state = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
    const target = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    target.search = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(url), response_type: "code", scope: DRIVE_SCOPE,
      access_type: "offline", prompt: "consent", include_granted_scopes: "true", state,
    });
    return new Response(null, { status: 302, headers: {
      Location: target.href,
      "Set-Cookie": "cp_drive_state=" + state + "; Path=/api/drive; Max-Age=600; HttpOnly; Secure; SameSite=Lax",
      "Cache-Control": "no-store",
    } });
  }
  if (route === "callback" && request.method === "GET") {
    const state = cookie(request, "cp_drive_state");
    const clear = "cp_drive_state=; Path=/api/drive; Max-Age=0; HttpOnly; Secure; SameSite=Lax";
    if (url.searchParams.get("error")) return Response.redirect(url.origin + "/?drive=cancelado", 302);
    if (!state || state !== url.searchParams.get("state")) return html("<p>La conexión con Google expiró. Vuelve a la app e inténtalo otra vez.</p><p><a style='color:#ff7892' href='/'>Volver a Contraplano</a></p>", 400);
    const { ok, data } = await googleToken(env, { code: url.searchParams.get("code") || "", grant_type: "authorization_code", redirect_uri: redirectUri(url) });
    if (!ok || !data.refresh_token) return html("<p>Google no entregó el permiso de Drive (" + String(data.error || "sin permiso de larga duración").replace(/[<>&]/g, "") + "). Vuelve a intentarlo.</p><p><a style='color:#ff7892' href='/'>Volver a Contraplano</a></p>", 502);
    await env.CONTRAPLANO.put(REFRESH_KEY, data.refresh_token);
    return new Response(null, { status: 302, headers: { Location: url.origin + "/?drive=conectado", "Set-Cookie": clear, "Cache-Control": "no-store" } });
  }
  // Las demás rutas solo desde la propia app.
  const origin = request.headers.get("Origin");
  if ((origin && origin !== url.origin) || request.headers.get("X-Contraplano") !== "1") return json({ error: { message: "Origen no permitido." } }, 403);
  if (route === "status" && request.method === "GET") {
    return json({ configured: driveReady(env), connected: driveReady(env) && Boolean(await env.CONTRAPLANO.get(REFRESH_KEY)) });
  }
  if (route === "token" && request.method === "POST") {
    if (!driveReady(env)) return json({ error: { message: "Drive no está configurado." } }, 412);
    const refresh = await env.CONTRAPLANO.get(REFRESH_KEY);
    if (!refresh) return json({ error: { message: "Drive no está conectado." } }, 409);
    const { ok, data } = await googleToken(env, { refresh_token: refresh, grant_type: "refresh_token" });
    if (!ok) {
      if (data.error === "invalid_grant") await env.CONTRAPLANO.delete(REFRESH_KEY);
      return json({ error: { message: "Google no renovó el acceso a Drive. Vuelve a conectarlo.", code: data.error || "" } }, data.error === "invalid_grant" ? 409 : 502);
    }
    return json({ access_token: data.access_token, expires_in: data.expires_in || 3600 });
  }
  if (route === "disconnect" && request.method === "POST") {
    const refresh = env.CONTRAPLANO && await env.CONTRAPLANO.get(REFRESH_KEY);
    if (refresh) {
      await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: refresh }) }).catch(() => {});
      await env.CONTRAPLANO.delete(REFRESH_KEY);
    }
    return json({ connected: false });
  }
  return json({ error: { message: "Ruta no permitida." } }, 404);
}

// ---------- Rutas ----------
async function handleApi(request, env, ctx, url) {
  if (url.pathname.startsWith("/api/drive/")) {
    const denied = await verifyAccess(request, env, ctx);
    if (denied) return url.pathname.endsWith("/connect") || url.pathname.endsWith("/callback") ? html("<p>" + denied + "</p>", 401) : json({ error: { message: denied } }, 401);
    return handleDrive(request, env, url);
  }
  // Diagnóstico visible desde el navegador: solo indica qué falta, nunca valores secretos.
  if (url.pathname === "/api/estado" && request.method === "GET") {
    const denied = await verifyAccess(request, env, ctx);
    return json({
      acceso: denied || "ok",
      sesion: {
        ctxAccess: Boolean(ctx?.access),
        cabeceraJwt: Boolean(request.headers.get("Cf-Access-Jwt-Assertion")),
        cookie: /(?:^|;\s*)CF_Authorization=/.test(request.headers.get("Cookie") || ""),
        equipoFijo: Boolean(accessTeam(env)),
        kv: Boolean(env.CONTRAPLANO),
      },
      claves: denied ? null : Object.fromEntries(Object.entries(UPSTREAMS).map(([name, upstream]) => [name, Boolean(upstream.secret(env))])),
      drive: denied ? null : { configurado: driveReady(env) },
    });
  }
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

  const match = url.pathname.match(/^\/api\/ai\/(gemini|claude|openai|youtube|getsongbpm|deezer|elevenlabs|wavespeed)(\/.*)$/);
  const upstream = match && UPSTREAMS[match[1]];
  const method = upstream && routeMethod(upstream, match[2]);
  if (!method) return json({ error: { message: "Ruta no permitida." } }, 404);
  if (request.method !== method) return json({ error: { message: "Método no permitido." } }, 405);
  const key = upstream.secret(env);
  if (!key) return json({ error: { message: "No hay una clave guardada en la nube para " + match[1] + "." } }, 412);
  if (match[1] === "wavespeed" && match[2].startsWith("/media/")) return wavespeedMedia(match[2], key);
  if (match[1] === "deezer" && match[2].startsWith("/preview/")) return deezerPreview(match[2]);

  const target = new URL(upstream.origin + match[2]);
  for (const [name, value] of url.searchParams) if (name !== "key") target.searchParams.append(name, value);
  const headers = new Headers();
  if (request.headers.get("Content-Type")) headers.set("Content-Type", request.headers.get("Content-Type"));
  for (const name of upstream.pass || []) if (request.headers.get(name)) headers.set(name, request.headers.get(name));
  upstream.auth(headers, key);

  if (LONG_CALLS.has(match[1])) {
    let body;
    try { body = JSON.parse(await request.text()); } catch { body = null; }
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: { message: "Solicitud no válida." } }, 400);
    streamRequest(match[1], target, body);
    headers.set("Content-Type", "application/json");
    return keepAlive(fetch(target, { method, headers, body: JSON.stringify(body) }), ctx, match[1]);
  }
  const response = await fetch(target, {
    method,
    headers,
    body: method === "GET" ? undefined : request.body,
  });
  const out = new Headers({ "Content-Type": response.headers.get("Content-Type") || "application/json", "Cache-Control": "no-store" });
  for (const name of upstream.expose || []) if (response.headers.get(name)) out.set(name, response.headers.get(name));
  return new Response(response.body, { status: response.status, headers: out });
}

// Analizar un video o escribir con mucho esfuerzo puede tardar más de 100 segundos. Cloudflare corta
// con un error 524 tanto la respuesta a la app como la llamada del Worker a la IA si no empiezan antes.
// Por eso: (1) a la IA se le pide la respuesta en streaming, que empieza enseguida, y aquí se arma de
// nuevo como una respuesta normal; (2) a la app se le responde al instante y se le mandan espacios cada
// 15 s mientras tanto (un JSON admite espacios delante). Si la IA falla, su error llega en el cuerpo
// con "contraplanoStatus" para que la app sepa qué código devolvió.
const LONG_CALLS = new Set(["gemini", "claude", "openai"]);

function streamRequest(provider, target, body) {
  if (provider === "gemini") {
    target.pathname = target.pathname.replace(/:generateContent$/, ":streamGenerateContent");
    target.searchParams.set("alt", "sse");
    // Los resúmenes del razonamiento llegan mientras piensa y mantienen viva la conexión; la app los descarta.
    const thinking = body.generationConfig?.thinkingConfig;
    if (thinking && typeof thinking === "object") thinking.includeThoughts = true;
  } else {
    body.stream = true;
  }
}

const relayError = (message, status) => ({ error: { message }, contraplanoStatus: status });
const CLAUDE_ERRORS = { invalid_request_error: 400, authentication_error: 401, permission_error: 403, not_found_error: 404, request_too_large: 413, rate_limit_error: 429, api_error: 500, overloaded_error: 529 };

// Lee los eventos SSE de la IA y devuelve la misma forma que su respuesta sin streaming.
// Con búsqueda de Google, Gemini puede repartir las fuentes entre varios fragmentos del stream.
function mergeGrounding(previous, next) {
  if (!previous) return { ...next };
  const merged = { ...previous };
  for (const [key, value] of Object.entries(next)) {
    if (Array.isArray(value) && Array.isArray(merged[key])) {
      const seen = new Set(merged[key].map(item => JSON.stringify(item)));
      merged[key] = [...merged[key], ...value.filter(item => !seen.has(JSON.stringify(item)))];
    } else merged[key] = value;
  }
  return merged;
}

async function collectStream(provider, response) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  const gemini = { text: "", parts: [], candidate: {}, result: {} };
  const claude = { content: [], usage: {}, result: { type: "message" } };
  let final = null;
  const handle = (data) => {
    let event;
    try { event = JSON.parse(data); } catch { return null; }
    if (!event || typeof event !== "object") return null;
    if (provider === "gemini") {
      if (event.error) return relayError(event.error.message || "", Number(event.error.code) || 500);
      for (const key of ["promptFeedback", "usageMetadata", "modelVersion", "responseId"]) if (event[key]) gemini.result[key] = event[key];
      const candidate = event.candidates?.[0];
      if (candidate) {
        for (const part of candidate.content?.parts || []) {
          if (part.thought) continue;
          if (typeof part.text === "string" && Object.keys(part).every(key => key === "text" || key === "thoughtSignature")) gemini.text += part.text;
          else gemini.parts.push(part);
        }
        for (const key of ["finishReason", "safetyRatings", "citationMetadata"]) if (candidate[key]) gemini.candidate[key] = candidate[key];
        if (candidate.groundingMetadata) gemini.candidate.groundingMetadata = mergeGrounding(gemini.candidate.groundingMetadata, candidate.groundingMetadata);
      }
      return null;
    }
    if (provider === "claude") {
      if (event.type === "error") return relayError(event.error?.message || "", CLAUDE_ERRORS[event.error?.type] || 500);
      if (event.type === "message_start") {
        const { content, ...message } = event.message || {};
        Object.assign(claude.result, message);
        claude.usage = { ...(message.usage || {}) };
      } else if (event.type === "content_block_start") {
        claude.content[event.index] = { ...event.content_block };
      } else if (event.type === "content_block_delta") {
        const block = claude.content[event.index];
        const delta = event.delta || {};
        if (block && delta.type === "text_delta") block.text = (block.text || "") + delta.text;
        else if (block && delta.type === "thinking_delta") block.thinking = (block.thinking || "") + delta.thinking;
      } else if (event.type === "message_delta") {
        Object.assign(claude.result, event.delta || {});
        Object.assign(claude.usage, event.usage || {});
      } else if (event.type === "message_stop") {
        final = { ...claude.result, content: claude.content.filter(Boolean), usage: claude.usage };
      }
      return null;
    }
    if (event.type === "error") return relayError(event.message || event.error?.message || "", 500);
    if (event.type === "response.failed") return relayError(event.response?.error?.message || "", 500);
    if (event.type === "response.completed" || event.type === "response.incomplete") final = event.response;
    return null;
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buffer += value;
    const blocks = buffer.replace(/\r\n/g, "\n").split("\n\n");
    buffer = done ? "" : blocks.pop();
    for (const block of blocks) {
      const data = block.split("\n").filter(line => line.startsWith("data:")).map(line => line.slice(5).replace(/^ /, "")).join("\n");
      if (!data || data === "[DONE]") continue;
      const failure = handle(data);
      if (failure) { reader.cancel().catch(() => {}); return failure; }
    }
    if (done) break;
  }
  if (provider === "gemini") {
    if (!gemini.candidate.finishReason && !gemini.text && !gemini.result.promptFeedback) return relayError("La respuesta de Gemini se cortó antes de terminar.", 502);
    const parts = [...(gemini.text ? [{ text: gemini.text }] : []), ...gemini.parts];
    return { ...gemini.result, candidates: [{ content: { role: "model", parts }, ...gemini.candidate }] };
  }
  return final || relayError("La respuesta de la IA se cortó antes de terminar.", 502);
}

function keepAlive(pending, ctx, provider) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const space = new TextEncoder().encode(" ");
  const finish = async (payload) => {
    await writer.write(new TextEncoder().encode(JSON.stringify(payload)));
    await writer.close();
  };
  const run = async () => {
    writer.write(space).catch(() => {});
    const timer = setInterval(() => writer.write(space).catch(() => {}), 15000);
    try {
      const response = await pending;
      if (response.ok && response.body && /event-stream/.test(response.headers.get("Content-Type") || "")) {
        await finish(await collectStream(provider, response));
      } else if (response.ok && response.body) {
        clearInterval(timer);
        writer.releaseLock();
        await response.body.pipeTo(writable);
      } else {
        const text = await response.text();
        let payload = null;
        try { payload = JSON.parse(text); } catch { /* Error sin JSON. */ }
        // Sin JSON (una página de error, por ejemplo) solo se pasa el código: la app explica qué hacer.
        if (!payload || typeof payload !== "object" || Array.isArray(payload)) payload = { error: { message: "" } };
        payload.contraplanoStatus = response.ok ? 502 : response.status;
        await finish(payload);
      }
    } catch {
      await finish(relayError("El intermediario no pudo completar la llamada.", 502)).catch(() => writable.abort().catch(() => {}));
    } finally {
      clearInterval(timer);
    }
  };
  ctx.waitUntil(run());
  return new Response(readable, { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store, no-transform" } });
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
