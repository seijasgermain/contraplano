// Una llamada a la nube que no recibe respuesta (se cortó internet o algo del navegador la frenó) no deja un
// «Failed to fetch»: si solo lee, se repite hasta dos veces; si hace un cambio, no se repite sola.
export const SIN_RESPUESTA = "La nube no respondió. Revisa tu conexión a internet y toca Reintentar. Si sigue, prueba en una ventana de incógnito: una extensión del navegador o una VPN puede estar frenando la llamada.";
const SIN_RESPUESTA_CAMBIO = "La nube no respondió y no sabemos si el cambio se hizo. Revisa tu conexión, recarga la página y míralo antes de repetirlo.";
const ESPERAS = [600, 1800];

/** @param {typeof fetch} pedir */
export async function pedirALaNube(pedir, ruta, opciones = {}, { esperar = (ms) => new Promise((listo) => setTimeout(listo, ms)) } = {}) {
  const lee = (opciones.method || "GET") === "GET";
  for (let intento = 0; ; intento++) {
    try {
      return await pedir(ruta, opciones);
    } catch (error) {
      if (lee && intento < ESPERAS.length) { await esperar(ESPERAS[intento]); continue; }
      throw Object.assign(new Error(lee ? SIN_RESPUESTA : SIN_RESPUESTA_CAMBIO, { cause: error }), { code: "sin-red" });
    }
  }
}
