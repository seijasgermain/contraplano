// Contraplano · intermediario para las claves API guardadas como secretos en Cloudflare.
// Las claves nunca llegan al navegador: este Worker las añade a cada llamada.
// Solo responde a peticiones que llegan con una sesión válida de Cloudflare Access.
// Raíz de composición. Capas: entrada/ (rutas /api/...), casos/ (cuentas y gastos), datos/ (esquema D1),
// proveedores/ (Access, proxy a las IA, streaming, cifrado, lista de servicios), comun/ (respuestas).
import { json } from "./comun/respuestas.js";
import { handleApi } from "./entrada/rutas.js";
import { appDeEnsayo } from "./entrada/app-ensayo.js";

// Workflow que escribe los prompts en la nube (enlace PROMPTS en wrangler.jsonc).
export { EscribirPrompts } from "./flujos/prompts.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env, ctx, url);
      } catch (error) {
        // Queda en los registros de Cloudflare (ruta y motivo, sin parámetros ni cookies) para saber qué falló.
        const motivo = String(error?.message || error);
        console.error("Fallo en " + request.method + " " + url.pathname + ": " + motivo.slice(0, 300));
        const base = /\bD1(?:_|\b)/.test(motivo);
        return json({ error: { message: base ? "La base de datos de la nube no respondió. Espera un momento y recarga la página." : "El intermediario no pudo completar la llamada.", code: base ? "base-de-datos" : "" } }, 502);
      }
    }
    if (String(env.ENTORNO || "") === "staging") {
      const propia = await appDeEnsayo(request, env, url);
      if (propia) return propia;
    }
    return env.ASSETS.fetch(request);
  },
};
