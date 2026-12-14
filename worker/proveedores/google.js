// Google (OpenID Connect): cambia el código de un solo uso por el id_token. El secreto nunca sale de la nube.
export const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";

export const googleListo = (env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

/** @returns {Promise<{ ok: boolean, idToken?: string }>} */
export async function cambiarCodigo(env, { code, redirectUri, verifier }) {
  try {
    const response = await fetch(GOOGLE_TOKEN, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, code, code_verifier: verifier,
        grant_type: "authorization_code", redirect_uri: redirectUri,
      }),
    });
    const data = await response.json().catch(() => ({}));
    return response.ok && typeof data.id_token === "string" ? { ok: true, idToken: data.id_token } : { ok: false };
  } catch {
    return { ok: false };
  }
}

/** Reto PKCE: huella SHA-256 del verificador, en base64url. */
export async function retoPkce(verifier) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
