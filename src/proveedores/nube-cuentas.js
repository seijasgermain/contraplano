// La nube de cuentas (/api/auth/* y /api/admin/*): traduce cada acción a su llamada HTTP.
// Es el único lugar de la app que conoce esas rutas.
import { pedirALaNube } from "./nube-pedir.js";

const CABECERAS = { "X-Contraplano": "1", "Content-Type": "application/json" };

/** @param {typeof fetch} [pedir] */
export function crearNubeCuentas(pedir = (...argumentos) => fetch(...argumentos)) {
  async function api(ruta, { metodo = "GET", datos } = {}) {
    const response = await pedirALaNube(pedir, ruta, { headers: CABECERAS, credentials: "same-origin", method: metodo, body: datos === undefined ? undefined : JSON.stringify(datos), redirect: "manual" });
    const json = response.headers.get("Content-Type")?.includes("json") ? await response.json().catch(() => null) : null;
    if (!response.ok) throw new Error(json?.error?.message || "La nube respondió " + response.status + ". Intenta otra vez.");
    return json || {};
  }

  return {
    /** Estado de las cuentas, o null si no hay nube (la app funciona sin cuentas). */
    async estado() {
      try {
        const response = await pedir("/api/auth/estado", { headers: { "X-Contraplano": "1" }, credentials: "same-origin", redirect: "manual", signal: AbortSignal.timeout(10000) });
        return response.ok && response.headers.get("Content-Type")?.includes("json") ? await response.json() : null;
      } catch {
        return null;
      }
    },
    urlGoogle: "/api/auth/google",
    entrar: (email, clave) => api("/api/auth/entrar", { metodo: "POST", datos: { email, clave } }),
    primeraAdmin: (datos) => api("/api/auth/primer-admin", { metodo: "POST", datos }),
    leerEnlace: (token) => api("/api/auth/enlace?token=" + encodeURIComponent(token)),
    usarEnlace: (datos) => api("/api/auth/enlace", { metodo: "POST", datos }),
    salir: (todos = false) => api(todos ? "/api/auth/salir-todo" : "/api/auth/salir", { metodo: "POST" }),
    cambiarClave: (datos) => api("/api/auth/clave", { metodo: "POST", datos }),
    miGasto: () => api("/api/auth/mi-gasto"),
    reportarGasto: (gasto) => api("/api/auth/gasto", { metodo: "POST", datos: gasto }),
    usuarios: () => api("/api/admin/usuarios"),
    invitar: (datos) => api("/api/admin/invitar", { metodo: "POST", datos }),
    enlaceClave: (usuarioId) => api("/api/admin/enlace-clave", { metodo: "POST", datos: { usuario_id: usuarioId } }),
    cambiarUsuario: (datos) => api("/api/admin/usuario", { metodo: "POST", datos }),
  };
}
