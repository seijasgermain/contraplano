// Modo simulado (Worker de staging con SIMULADO=si): respuestas de mentira con la misma forma que las reales,
// para probar todos los flujos sin gastar. Reglas puras: reciben el pedido y devuelven los datos.
// Lo que se reconoce por el esquema que pide la app (guion, prompts, ropa, análisis…); lo demás se rellena
// siguiendo el esquema tal cual.

const SIM = " (simulado)";

/** Índices de cortes que aparecen en el pedido ("index":7), sin repetir y en orden. */
export function indicesDelPedido(texto) {
  const vistos = [];
  for (const m of String(texto).matchAll(/\\?"index\\?"\s*:\s*(\d{1,4})/g)) {
    const n = Number(m[1]);
    if (!vistos.includes(n)) vistos.push(n);
  }
  return vistos;
}

/** El primer objeto JSON de una línea del pedido que tenga esa clave (la app manda los datos como JSON). */
function datosDelPedido(texto, clave) {
  for (const linea of String(texto).split("\n")) {
    const limpia = linea.trim();
    if (!limpia.startsWith("{") || !limpia.includes('"' + clave + '"')) continue;
    try { return JSON.parse(limpia); } catch { /* Otra línea. */ }
  }
  return null;
}

const props = (esquema) => (esquema && esquema.properties) || {};
const tiene = (esquema, ...claves) => claves.every((clave) => clave in props(esquema));
const itemsDe = (esquema, clave) => props(esquema)[clave]?.items;

/** Rellena un esquema JSON con valores de ejemplo (lo que no se reconoce). */
export function rellenar(esquema, nombre = "") {
  if (!esquema || typeof esquema !== "object") return null;
  const tipo = Array.isArray(esquema.type) ? esquema.type.find((t) => t !== "null") : esquema.type;
  if (esquema.enum) return esquema.enum[0];
  if (tipo === "object") return Object.fromEntries(Object.entries(props(esquema)).map(([clave, sub]) => [clave, rellenar(sub, clave)]));
  if (tipo === "array") return Array.from({ length: Math.max(1, esquema.minItems || 0) }, () => rellenar(esquema.items, nombre));
  if (tipo === "integer") return 1;
  if (tipo === "number") return 1;
  if (tipo === "boolean") return false;
  return nombre ? "Texto de ejemplo para " + nombre + SIM : "Texto de ejemplo" + SIM;
}

function guion(texto) {
  const musica = datosDelPedido(texto, "analisisMusical")?.analisisMusical;
  // Cortes de unos 4 s, como haría la IA: un video de 8 min no puede tener 6 cortes de 80 s.
  const segundos = Number(datosDelPedido(texto, "segundos")?.segundos) || 60;
  const secciones = Array.isArray(musica?.sections) ? musica.sections.slice(0, 10) : [];
  const escenas = secciones.length || Math.max(1, Math.min(10, Math.round(segundos / 30)));
  const largo = (i) => {
    const s = secciones[i];
    const tramo = s && Number.isFinite(s.end - s.start) && s.end > s.start ? s.end - s.start : segundos / escenas;
    return Math.max(1, Math.min(Math.floor(180 / escenas), Math.round(tramo / 4)));
  };
  const cuts = [];
  for (let chapter = 0; chapter < escenas; chapter++) {
    for (let k = 0; k < largo(chapter); k++) {
      const cantada = Boolean(musica?.sections?.[chapter]?.vocals) && k === 0;
      cuts.push({
        chapter, duration: 4, shot: ["Plano general", "Plano medio", "Primer plano"][k % 3], camera: k % 2 ? "Cámara en mano" : "Fija",
        action: "Acción de ejemplo " + (cuts.length + 1) + SIM, cast: "Protagonista", wardrobe: "Chaqueta negra y jeans azules",
        location: "Calle de noche", locationId: "E1", speed: "Normal", dialogue: "", castIds: ["P1"], castLooks: [], lipsync: cantada,
      });
    }
  }
  return {
    title: "Propuesta" + SIM, summary: "Resumen de ejemplo para probar el flujo sin gastar.", visual: "Luz de neón, contraste alto.",
    cast: [{ id: "P1", name: "Protagonista", look: "Pelo corto oscuro", wardrobe: "Chaqueta negra y jeans azules", measures: "", newLooks: [] }],
    locations: [{ id: "E1", name: "Calle de noche", description: "Calle mojada con letreros de neón" + SIM, measures: "" }],
    chapters: Array.from({ length: escenas }, (_, i) => ({ title: "Escena " + (i + 1) + SIM, story: "Qué pasa en la escena " + (i + 1) + ".", audio: musica ? "Sección " + (i + 1) : "" })),
    cuts,
  };
}

function analisisCancion(texto) {
  const segundos = Number(String(texto).match(/canción completa de ([\d.]+) segundos/)?.[1]) || 120;
  const partes = 4;
  return {
    bpm: 100, description: "Pop de ejemplo, energía media" + SIM, rhythm: ["Bailable"], voice: ["Alegre"], genre: "Pop",
    sections: Array.from({ length: partes }, (_, i) => ({ start: Math.round((segundos * i) / partes * 10) / 10, name: ["Intro", "Verso", "Coro", "Final"][i], type: ["intro", "verso", "coro", "final"][i], energy: i === 2 ? "alta" : "media", vocals: i === 1 || i === 2 })),
  };
}

function referencia(esquema) {
  const base = {
    pattern: "Cortes cada 2 segundos, alternando plano general y primer plano" + SIM,
    cuts: Array.from({ length: 6 }, (_, i) => ({ start: i * 2, duration: 2, shot: i % 2 ? "Primer plano" : "Plano general", camera: "Fija", action: "Acción de referencia " + (i + 1), cast: "Persona", wardrobe: "", location: "Interior", speed: "Normal" })),
  };
  // Desglose de cámara (y en videoclips, sección y si canta) cuando el esquema lo pide.
  const corte = itemsDe(esquema, "cuts");
  if (corte && tiene(corte, "angle")) {
    const musical = tiene(corte, "sings");
    base.cuts = base.cuts.map((cut, i) => ({ ...cut, angle: i === 4 ? "contrapicado" : "normal", position: i % 2 ? "frontal" : "tres cuartos", height: "ojos",
      focus: i === 2 ? "Manos" : "Cantante", transition: "corte directo",
      ...(musical ? { section: i < 2 ? "verso" : "coro", sings: i % 2 ? "sí" : "no", mouth: i % 2 ? "sí" : "no" } : {}) }));
    if (musical) base.cuts[0].duration = 1.7;
  }
  if (!tiene(esquema, "scenes", "arc")) return base;
  // Análisis completo para la biblioteca: escenas, arco, paleta, sonido y recursos.
  return {
    ...base,
    suggestion: { title: "Video de ejemplo" + SIM, kind: "narrative", genre: "Terror", format: "16:9" },
    scenes: [{ start: 0, end: 6, title: "Casa en calma" + SIM, location: "Sala" }, { start: 6, end: 12, title: "El susto" + SIM, location: "Pasillo" }],
    arc: [{ start: 0, beat: "Presentación", note: "Calma con planos largos" + SIM }, { start: 6, beat: "Clímax", note: "Cortes rápidos y golpe de sonido" + SIM }],
    palette: [{ start: 0, end: 12, colors: ["#1b2433", "#3e4f5e", "#c9a46a"], light: "Noche azul" + SIM }],
    sound: [{ start: 1, end: 3, kind: "diálogo", who: "Voz 1", text: "¿Hay alguien ahí?" + SIM }, { start: 6, end: 7, kind: "efecto", who: "", text: "Golpe" }],
    devices: [{ name: "Plano fijo largo antes del susto" + SIM, how: "Mantener la cámara quieta varios segundos", start: 4 }],
  };
}

const promptImagen = (i) => "Cinematic still for cut " + i + ", a young person in a black jacket and blue jeans on a neon-lit street at night, 16:9" + SIM + ".";
const promptVideo = (i) => "The person walks toward the camera as it tracks slowly, cut " + i + SIM + ".";

// Búsqueda por BPM: cinco canciones de ejemplo al tempo pedido, con género, tipo y porqué (todas marcadas como simuladas).
// Con sensación e interpretación distintas, para ver «Se parece en / No se parece en» en las tarjetas.
const CANCIONES = [
  ["Artista Simulado Uno", "Cancion Uno", 0.4, "Pop", "Interpretación", ["Bailable"], ["Alegre"]],
  ["Artista Simulado Dos", "Cancion Dos", -1.2, "Rock", "Narrativo", ["Pausada"], ["Dramática"]],
  ["Artista Simulado Tres", "Cancion Tres", 2.1, "Pop", "Mixto", ["Enérgica"], ["Desafiante"]],
  ["Artista Simulado Cuatro", "Cancion Cuatro", -0.3, "Electrónica", "Conceptual", ["Bailable", "Enérgica"], []],
  ["Artista Simulado Cinco", "Cancion Cinco", 1.5, "Balada", "Interpretación", ["Lenta"], ["Romántica"]],
];

export function cancionesDeEjemplo(texto) {
  const bpm = Number(String(texto || "").match(/tempo sea (\d{2,3}(?:[.,]\d)?) BPM/)?.[1]?.replace(",", ".")) || 120;
  return { songs: CANCIONES.map(([artist, title, delta, genre, videoType, rhythm, voice]) => ({
    artist, title, bpm: Math.round((bpm + delta) * 10) / 10, genre, videoType, rhythm, voice,
    source: "https://www.google.com/search?q=" + encodeURIComponent(artist + " " + title + " bpm"),
    reason: "Ejemplo para probar la búsqueda sin gastar" + SIM + ".",
  })) };
}

/** YouTube simulado: cada búsqueda devuelve un video público con más de 10 millones de vistas y el título buscado. */
export function youtubeDeEjemplo(ruta, parametros) {
  const idDe = (texto) => ("sim" + [...texto].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36) + "xxxxxxxx").slice(0, 11);
  if (ruta.endsWith("/search")) {
    const q = String(parametros.get("q") || "").replace(/ official video$/i, "");
    return { items: q ? [{ id: { videoId: idDe(q) } }] : [] };
  }
  if (ruta.endsWith("/videos")) {
    const ids = String(parametros.get("id") || "").split(",").filter(Boolean);
    return { items: ids.map((id) => {
      const cancion = CANCIONES.find(([artista, titulo]) => idDe(artista + " " + titulo) === id);
      if (!cancion) return null;
      return { id, status: { privacyStatus: "public" }, statistics: { viewCount: String(12000000 + cancion[1].length * 1000000) },
        snippet: { title: cancion[0] + " - " + cancion[1] + " (Official Video)", channelTitle: cancion[0] }, contentDetails: { duration: "PT3M30S" } };
    }).filter(Boolean) };
  }
  return { items: [] };
}

/** Datos simulados para el esquema y el texto que manda la app a la IA. */
export function datosDeIA(esquema, texto) {
  const cortes = itemsDe(esquema, "cuts");
  if (tiene(esquema, "chapters", "cuts")) return guion(texto);
  if (tiene(esquema, "bpm", "sections")) return analisisCancion(texto);
  if (tiene(esquema, "pattern", "cuts")) return referencia(esquema);
  if (tiene(esquema, "paragraphs")) {
    // Voz en off continua: un párrafo cada tres cortes.
    return { paragraphs: indicesDelPedido(texto).filter((_, i) => i % 3 === 0).map((cut) => ({ cut, es: "Voz en off de ejemplo que entra en el corte " + cut + " y sigue sobre los siguientes.", en: "Sample voice-over that starts on cut " + cut + " and carries on." })) };
  }
  if (tiene(esquema, "soundtrack", "cuts")) {
    return { soundtrack: "Música ambiental suave" + SIM, cuts: indicesDelPedido(texto).map((index, i) => ({
      index, sfx: "Lluvia suave" + SIM, es: "Narración de ejemplo del corte " + index + ".", en: "Sample narration for cut " + index + ".", loop: false,
      // Música de ejemplo: cambia cada 3 cortes y calla el quinto.
      music: i === 4 ? "none" : i % 3 === 0 ? "new" : "follow", musicPrompt: i % 3 === 0 ? "Soft piano and strings" + SIM : "", mood: ["nostalgica", "suspenso", "calma"][Math.floor(i / 3) % 3],
    })) };
  }
  if (cortes && tiene(cortes, "index", "image", "inicio")) {
    return { cuts: indicesDelPedido(texto).map((index) => ({ index, image: promptImagen(index), video: promptVideo(index), inicio: "Plano general de la protagonista.", pasa: "Camina hacia la cámara.", camara: "La sigue lentamente.", final: "Se detiene.", marcas: [] })) };
  }
  if (cortes && tiene(cortes, "index", "image", "marcas")) {
    return { cuts: indicesDelPedido(texto).map((index) => ({ index, image: promptImagen(index), video: promptVideo(index), marcas: [] })) };
  }
  if (cortes && tiene(cortes, "index", "video")) return { cuts: indicesDelPedido(texto).map((index) => ({ index, video: promptVideo(index) })) };
  if (tiene(esquema, "image", "video", "marcas")) return { image: promptImagen(1), video: promptVideo(1), marcas: [] };
  if (tiene(esquema, "description", "wardrobe", "measures")) return { description: "Persona de ejemplo, pelo corto oscuro" + SIM, wardrobe: "Chaqueta negra y jeans azules", measures: "1,70 m" };
  if (tiene(esquema, "start", "reason")) return { start: 0, reason: "Empieza con el coro" + SIM };
  if (tiene(esquema, "ids")) return { ids: [] };
  // «Escuchar estas 3»: lo que «oye» en el videoclip.
  if (tiene(esquema, "rhythm", "voice") && Object.keys(props(esquema)).length === 2) return { rhythm: ["Bailable"], voice: ["Desafiante"] };
  if (tiene(esquema, "songs")) return cancionesDeEjemplo(texto);
  return rellenar(esquema);
}

/** El esquema y el texto de un pedido a Gemini, Claude u OpenAI. */
export function leerPedidoIA(proveedor, cuerpo) {
  if (proveedor === "gemini") {
    const config = cuerpo?.generationConfig || {};
    const texto = (cuerpo?.contents || []).flatMap((c) => c.parts || []).map((p) => p.text || "").join("\n");
    return { esquema: config.responseJsonSchema || config.responseSchema, texto };
  }
  if (proveedor === "claude") {
    const texto = (cuerpo?.messages || []).flatMap((m) => (Array.isArray(m.content) ? m.content : [{ text: m.content }])).map((p) => p.text || "").join("\n");
    return { esquema: cuerpo?.output_config?.format?.schema || cuerpo?.tools?.[0]?.input_schema, texto };
  }
  const entrada = Array.isArray(cuerpo?.input) ? cuerpo.input : [{ content: cuerpo?.input }];
  const texto = entrada.flatMap((m) => (Array.isArray(m.content) ? m.content : [{ text: m.content }])).map((p) => p.text || "").join("\n");
  return { esquema: cuerpo?.text?.format?.schema, texto };
}

/** Envuelve el JSON con la forma de respuesta de cada IA (con uso de tokens en cero: no cuesta nada). */
export function respuestaDeIA(proveedor, datos, conBusqueda = false) {
  const text = JSON.stringify(datos);
  // Con búsqueda en Google la app exige que Gemini haya buscado: se simula la consulta.
  if (proveedor === "gemini") return { candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP", ...(conBusqueda ? { groundingMetadata: { webSearchQueries: ["búsqueda simulada"] } } : {}) }], usageMetadata: { promptTokenCount: 0, candidatesTokenCount: 0 } };
  if (proveedor === "claude") return { type: "message", role: "assistant", content: [{ type: "text", text }], stop_reason: "end_turn", usage: { input_tokens: 0, output_tokens: 0 } };
  return { output: [{ type: "message", content: [{ type: "output_text", text }] }], usage: { input_tokens: 0, output_tokens: 0 } };
}

// WaveSpeed: el tipo y el formato van dentro del id del trabajo, así no hace falta guardar nada.
const MODELOS_DE_IMAGEN = /nano-banana|seedream|flux/;

/** Id simulado de un trabajo de WaveSpeed según el modelo y el formato pedidos. */
export function idDeTrabajo(ruta, cuerpo, azar = Math.random) {
  const tipo = MODELOS_DE_IMAGEN.test(ruta) ? "img" : "vid";
  const vertical = /9:16|9\*16|720\*1280|1080\*1920|portrait/i.test(JSON.stringify(cuerpo || {}));
  return "sim-" + tipo + "-" + (vertical ? "v" : "h") + "-" + Math.floor(azar() * 1e12).toString(36);
}

/** El archivo de ejemplo (en /simulado/) que corresponde a un trabajo simulado. */
export function archivoDeTrabajo(id) {
  const [, tipo, orientacion] = String(id).split("-");
  const formato = orientacion === "v" ? "9x16" : "16x9";
  return tipo === "img" ? { ruta: "/simulado/imagen-" + formato + ".png", mime: "image/png" } : { ruta: "/simulado/video-" + formato + ".mp4", mime: "video/mp4" };
}

/** Segundos de audio que pide un pedido a ElevenLabs (narración, efecto o música). */
export function segundosDeAudio(ruta, cuerpo) {
  if (ruta.startsWith("/v1/sound-generation")) return Math.min(30, Math.max(0.5, Number(cuerpo?.duration_seconds) || 3));
  if (ruta.startsWith("/v1/music")) return Math.min(300, Math.max(3, (Number(cuerpo?.music_length_ms) || 10000) / 1000));
  return Math.min(60, Math.max(1, String(cuerpo?.text || "").length / 15));
}

/** WAV mono de 16 bits con un tono suave (se oye que hay audio, sin gastar). */
export function wavDeTono(segundos, frecuencia = 220, muestras = 16000) {
  const n = Math.round(segundos * muestras);
  const buffer = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buffer);
  const texto = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  texto(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); texto(8, "WAVE"); texto(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, muestras, true);
  v.setUint32(28, muestras * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); texto(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.sin((2 * Math.PI * frecuencia * i) / muestras) * 2000), true);
  return new Uint8Array(buffer);
}
