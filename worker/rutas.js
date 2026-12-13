import { accessTeam, verifyAccess } from "./acceso.js";
import { driveReady, handleDrive } from "./drive.js";
import { forward } from "./proxy.js";
import { json, html } from "./respuestas.js";
import { UPSTREAMS, routeMethod } from "./servicios.js";

// ---------- Rutas ----------
export async function handleApi(request, env, ctx, url) {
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
  return forward(request, env, ctx, url, match, upstream, method);
}
