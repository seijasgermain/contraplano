// La llave del dispositivo: habla con la nube (/api/auth/llave/*, /api/admin/llaves) y con el lector de huella
// o cara del equipo (WebAuthn, mediante @simplewebauthn/browser). La llave privada nunca sale del equipo.
import { pedirALaNube } from "./nube-pedir.js";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";

const CABECERAS = { "X-Contraplano": "1", "Content-Type": "application/json" };

// Errores del lector de huella traducidos a algo claro.
function errorDeHuella(error) {
  if (error?.name === "NotAllowedError" || error?.name === "AbortError") return Object.assign(new Error("No se confirmó la huella o la cara. Vuelve a intentarlo cuando quieras."), { cancelado: true });
  if (error?.name === "InvalidStateError") return Object.assign(new Error("Este dispositivo ya tiene una llave de Contraplano."), { yaExiste: true });
  if (error?.name === "NotSupportedError" || /not supported|no soporta/i.test(error?.message || "")) return new Error("Este navegador no puede usar huella ni cara. Prueba con Chrome, Safari o Edge actualizados.");
  return error instanceof Error ? error : new Error(String(error));
}

/** @param {typeof fetch} [pedir] */
export function crearNubeLlave(pedir = (...argumentos) => fetch(...argumentos)) {
  async function api(ruta, { metodo = "GET", datos } = {}) {
    const response = await pedirALaNube(pedir, ruta, { headers: CABECERAS, credentials: "same-origin", method: metodo, body: datos === undefined ? undefined : JSON.stringify(datos), redirect: "manual" });
    const json = response.headers.get("Content-Type")?.includes("json") ? await response.json().catch(() => null) : null;
    if (!response.ok) throw Object.assign(new Error(json?.error?.message || "La nube respondió " + response.status + ". Intenta otra vez."), { code: json?.error?.code || "" });
    return json || {};
  }

  return {
    disponible: () => typeof window !== "undefined" && Boolean(window.PublicKeyCredential),
    estado: () => api("/api/auth/llave/estado"),
    /** Crea la llave en este equipo (pide la huella) y la registra en la nube. */
    async crear() {
      const opciones = await api("/api/auth/llave/registro-opciones", { metodo: "POST", datos: {} });
      let respuesta;
      try { respuesta = await startRegistration({ optionsJSON: opciones }); } catch (error) { throw errorDeHuella(error); }
      return api("/api/auth/llave/registro", { metodo: "POST", datos: { respuesta } });
    },
    /** Firma con la huella (renueva el permiso si venció y deja una firma para un gasto grande o un cambio de seguridad). */
    async firmar(llaveId = "") {
      const opciones = await api("/api/auth/llave/firma-opciones", { metodo: "POST", datos: { llave_id: llaveId } });
      let respuesta;
      try { respuesta = await startAuthentication({ optionsJSON: opciones }); } catch (error) { throw errorDeHuella(error); }
      return api("/api/auth/llave/firma", { metodo: "POST", datos: { respuesta } });
    },
    llaves: () => api("/api/admin/llaves"),
    accion: (datos) => api("/api/admin/llaves", { metodo: "POST", datos }),
    seguridad: () => api("/api/admin/seguridad"),
    claves: () => api("/api/admin/claves"),
    accionClave: (datos) => api("/api/admin/claves", { metodo: "POST", datos }),
    higgsfield: () => api("/api/admin/higgsfield"),
    accionHiggsfield: (datos) => api("/api/admin/higgsfield", { metodo: "POST", datos }),
  };
}
