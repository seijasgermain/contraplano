import { cifrar, descifrar } from "../proveedores/cifrado.js";
import { html, json } from "../comun/respuestas.js";

// ---------- Google Drive: conexión única ----------
// El permiso de larga duración (refresh token) queda guardado en KV y nunca llega al navegador.
// El navegador solo recibe accesos de 1 hora para guardar en Drive.
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const REFRESH_KEY = "google:refresh";

export const driveReady = (env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.CONTRAPLANO);
const redirectUri = (url) => url.origin + "/api/drive/callback";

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

// Con cuentas, cada usuario tiene su propio permiso de Drive; sin cuentas, hay uno solo (como antes).
const claveDrive = (usuario) => usuario ? REFRESH_KEY + ":" + usuario.id : REFRESH_KEY;

export async function handleDrive(request, env, url, usuario = null) {
  const KEY = claveDrive(usuario);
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
    await env.CONTRAPLANO.put(KEY, await cifrar(env, data.refresh_token));
    return new Response(null, { status: 302, headers: { Location: url.origin + "/?drive=conectado", "Set-Cookie": clear, "Cache-Control": "no-store" } });
  }
  // Las demás rutas solo desde la propia app.
  const origin = request.headers.get("Origin");
  if ((origin && origin !== url.origin) || request.headers.get("X-Contraplano") !== "1") return json({ error: { message: "Origen no permitido." } }, 403);
  if (route === "status" && request.method === "GET") {
    return json({ configured: driveReady(env), connected: driveReady(env) && Boolean(await env.CONTRAPLANO.get(KEY)) });
  }
  if (route === "token" && request.method === "POST") {
    if (!driveReady(env)) return json({ error: { message: "Drive no está configurado." } }, 412);
    const refresh = await descifrar(env, await env.CONTRAPLANO.get(KEY));
    if (!refresh) return json({ error: { message: "Drive no está conectado." } }, 409);
    const { ok, data } = await googleToken(env, { refresh_token: refresh, grant_type: "refresh_token" });
    if (!ok) {
      if (data.error === "invalid_grant") await env.CONTRAPLANO.delete(KEY);
      return json({ error: { message: "Google no renovó el acceso a Drive. Vuelve a conectarlo.", code: data.error || "" } }, data.error === "invalid_grant" ? 409 : 502);
    }
    return json({ access_token: data.access_token, expires_in: data.expires_in || 3600 });
  }
  if (route === "disconnect" && request.method === "POST") {
    const refresh = env.CONTRAPLANO && await descifrar(env, await env.CONTRAPLANO.get(KEY));
    if (refresh) {
      await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: refresh }) }).catch(() => {});
    }
    if (env.CONTRAPLANO) await env.CONTRAPLANO.delete(KEY);
    return json({ connected: false });
  }
  return json({ error: { message: "Ruta no permitida." } }, 404);
}
