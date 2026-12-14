// ---------- Cloudflare Access ----------
let certCache = { team: "", keys: null, at: 0 };

const b64url = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4)), c => c.charCodeAt(0));

export function accessTeam(env) {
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

export async function verifyAccess(request, env, ctx) {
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
