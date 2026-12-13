// Contraplano · intermediario para las claves API guardadas como secretos en Cloudflare.
// Las claves nunca llegan al navegador: este Worker las añade a cada llamada.
// Solo responde a peticiones que llegan con una sesión válida de Cloudflare Access.
// Piezas: rutas.js (qué hace cada /api/...), acceso.js (Cloudflare Access), servicios.js (lista de
// servicios permitidos), proxy.js (reenvío con la clave), streaming.js (protección contra el 524),
// drive.js (conexión con Google Drive), respuestas.js (formatos comunes).
import { json } from "./respuestas.js";
import { handleApi } from "./rutas.js";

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
