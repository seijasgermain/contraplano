// Trabajos en la nube (worker/entrada/rutas-trabajos.js): pedir que la nube escriba los prompts por lotes,
// leer lo que ya llegó y detenerlo. Sin estado de la app.
const CABECERAS = { "X-Contraplano": "1" };

async function respuesta(pedido) {
  const datos = await pedido.json().catch(() => null);
  if (!pedido.ok) throw Object.assign(new Error(datos?.error?.message || "La nube respondió con un error (" + pedido.status + ")."), { status: pedido.status, code: datos?.error?.code || "" });
  return datos;
}

export function crearNubeTrabajos(pedir = (...a) => fetch(...a)) {
  return {
    /** Crea el trabajo; `costo` es lo que se estima gastar (la nube pide la huella si es un gasto grande). */
    async crear({ proyecto, proveedor, lotes, costo = 0 }) {
      return respuesta(await pedir("/api/trabajos/prompts", {
        method: "POST",
        headers: { ...CABECERAS, "Content-Type": "application/json", ...(costo > 0 ? { "X-Contraplano-Costo": String(Math.round(costo * 10000) / 10000) } : {}) },
        body: JSON.stringify({ proyecto, proveedor, lotes }),
      }));
    },
    async leer(id, vistos = []) {
      return respuesta(await pedir("/api/trabajos/" + encodeURIComponent(id) + (vistos.length ? "?vistos=" + vistos.join(",") : ""), { headers: CABECERAS, cache: "no-store" }));
    },
    async detener(id) {
      return respuesta(await pedir("/api/trabajos/" + encodeURIComponent(id) + "/detener", { method: "POST", headers: CABECERAS }));
    },
  };
}
