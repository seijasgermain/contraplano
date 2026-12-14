// Respuestas falsas para /api/*: la app cree que está en la nube con todas las claves,
// pero nada sale a internet ni gasta dinero.
export const CLAVES = { gemini: true, claude: true, openai: true, youtube: true, getsongbpm: false, deezer: true, elevenlabs: true, wavespeed: true };

// Envuelve un resultado JSON con la forma de respuesta de cada IA.
export function respuestaIA(proveedor, resultado) {
  const text = JSON.stringify(resultado);
  if (proveedor === "gemini") return { candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP" }], usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 500 } };
  if (proveedor === "claude") return { type: "message", role: "assistant", content: [{ type: "text", text }], stop_reason: "end_turn", usage: { input_tokens: 1000, output_tokens: 500 } };
  return { output: [{ type: "message", content: [{ type: "output_text", text }] }], usage: { input_tokens: 1000, output_tokens: 500 } };
}

// Prompts escritos por la "IA" para los cortes que pide la app.
export function promptsFalsos(cuerpo) {
  const indices = [...cuerpo.matchAll(/\\?"index\\?":(\d+),\\?"escena/g)].map((match) => Number(match[1]));
  return {
    cuts: indices.map((index) => ({
      index,
      image: "Cinematic still for cut " + index + ", a young courier on a dark street at dawn, wide shot, 16:9 horizontal.",
      video: "The courier walks forward as the camera tracks slowly for cut " + index + ", natural speed, 3 seconds.",
      inicio: "Plano general de la mensajera.", pasa: "Camina hacia la cámara.", camara: "Sigue lentamente.", final: "Termina cerca de la puerta.",
      marcas: [],
    })),
  };
}

/**
 * Activa las APIs falsas en la página.
 * @param {import("@playwright/test").Page} page
 * @param {{ drive?: object, ia?: (proveedor: string, cuerpo: string) => object }} opciones
 */
export async function apisFalsas(page, opciones = {}) {
  // app() da acceso al estado y a acciones de prueba, tanto en la versión armada (window.contraplano)
  // como en la antigua de un solo archivo (funciones globales).
  await page.addInitScript(() => {
    /* global state, stage, loadDemo, setStage */
    window.app = () => window.contraplano || { get state() { return state; }, get stage() { return stage; }, loadDemo: () => loadDemo(), setStage: (...args) => setStage(...args) };
  });
  const llamadas = [];
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    llamadas.push({ metodo: request.method(), ruta: url.pathname, cuerpo: request.postData() || "" });
    if (url.pathname === "/api/keys") return route.fulfill({ json: CLAVES });
    if (url.pathname === "/api/auth/estado" && opciones.cuentas) return route.fulfill({ json: opciones.cuentas });
    if (url.pathname === "/api/auth/google" && opciones.cuentas) return route.fulfill({ contentType: "text/html", body: "<p>Google</p>" });
    if (url.pathname === "/api/drive/status") return route.fulfill({ json: opciones.drive || { configured: true, connected: false } });
    const ia = url.pathname.match(/^\/api\/ai\/(gemini|claude|openai)\//);
    if (ia) {
      const cuerpo = request.postData() || "";
      const resultado = opciones.ia ? opciones.ia(ia[1], cuerpo) : promptsFalsos(cuerpo);
      // Igual que el intermediario real: espacios delante y luego el JSON.
      return route.fulfill({ status: 200, contentType: "application/json; charset=utf-8", body: "  " + JSON.stringify(respuestaIA(ia[1], resultado)) });
    }
    return route.fulfill({ status: 404, json: { error: { message: "Ruta no simulada en la prueba: " + url.pathname } } });
  });
  return llamadas;
}

// Bloquea fuentes externas para que las capturas no dependan de internet.
export async function sinRedExterna(page) {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
}

// Las capturas solo se comparan en GitHub (o con CAPTURAS=1), donde navegador y fuentes son siempre iguales.
export const capturasActivas = Boolean(process.env.CI || process.env.CAPTURAS);
