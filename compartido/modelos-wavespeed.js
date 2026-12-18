// Modelos de WaveSpeed (imagen, video, lipsync) con sus precios. Lo usan la app (para mostrar el costo)
// y la nube (para estimar el costo antes de llamar y pedir la huella en un gasto grande).
// ---------- WaveSpeed: imagen y video de cada corte ----------
// Ventana temporal: lo generado solo vive mientras está abierta; cada archivo se guarda al instante en la carpeta del proyecto.
export const WAVE_IMAGE_MODELS = {
  "nano-banana": {
    name: "Nano Banana 2.1 · Google", path: "/api/v3/google/nano-banana-2.1/text-to-image", refPath: "/api/v3/google/nano-banana-2.1/edit",
    prices: { "1k": 0.036, "2k": 0.054, "4k": 0.1215 }, resolution: "2k", maxRefs: 14, refEach: 0.0018, refFree: 0,
    note: "Sigue muy bien los prompts largos. Recibe hasta 14 fotos de referencia para mantener caras, vestuario y escenarios.",
  },
  "nano-banana-pro": {
    name: "Nano Banana Pro · Google", path: "/api/v3/google/nano-banana-pro/text-to-image", refPath: "/api/v3/google/nano-banana-pro/edit",
    prices: { "1k": 0.126, "2k": 0.126, "4k": 0.216 }, resolution: "2k", maxRefs: 14, refEach: 0, refFree: 0,
    note: "El modelo de imagen más capaz de Google: el que mejor mantiene caras y estilos. Más caro. Recibe hasta 14 fotos de referencia.",
  },
  seedream: {
    name: "Seedream 5.0 Pro · ByteDance", path: "/api/v3/bytedance/seedream-v5.0-pro", refPath: "/api/v3/bytedance/seedream-v5.0-pro/edit",
    prices: { "1k": 0.0405, "1.5k": 0.0405, "2k": 0.081 }, resolution: "2k", maxRefs: 10, refEach: 0.0027, refFree: 1,
    note: "Muy cinematográfico. Recibe hasta 10 fotos de referencia.",
  },
  flux: {
    name: "Flux 3 · Black Forest Labs", path: "/api/v3/black-forest-labs/flux-3/text-to-image",
    prices: { "1k": 0.048, "2k": 0.1 }, resolution: "1k",
    maxRefs: 0,
    note: "Fotorrealista y detallado. En la app todavía no recibe fotos de referencia: úsalo solo en cortes sin personajes con ficha.",
  },
};

export const WAVE_VIDEO_MODELS = {
  kling: {
    name: "Kling 4.0", path: "/api/v3/kwaivgi/kling-v4.0/image-to-video",
    prices: { "720p": 0.1413, "1080p": 0.2115 }, resolution: "720p", min: 3, max: 30, audio: "always", aspect: true,
    note: "Movimiento muy natural. El video trae sonido ambiente que puedes silenciar al editar.",
  },
  seedance: {
    name: "Seedance 2.5 Flash · ByteDance", path: "/api/v3/bytedance/seedance-2.5-flash/image-to-video",
    prices: { "480p": 0.108, "720p": 0.216, "1080p": 0.54 }, resolution: "720p", min: 4, max: 30, audio: "option",
    note: "Rápido. El sonido es opcional.",
  },
  magi: {
    name: "MAGI-2 · Sand AI", path: "/api/v3/sand-ai/magi-2/image-to-video",
    prices: { "1080p": 0.08 }, resolution: "1080p", min: 4, max: 30, audio: "option", aspect: true,
    note: "1080p a 25 fps y el más económico por segundo. El sonido es opcional.",
  },
};

// MAGI-2 directo con Sand AI, por lote (Batch API). Revisado el 17-dic-2026 en platform.sand.ai/docs:
// US$ 0,05/s (tiempo real 0,08), solo 1080p, 4–30 s, plazo de 1 a 168 h (72 h si no se dice, sin hora garantizada).
// El lote NO acepta primer cuadro exacto: las imágenes van como referencia (guían, no se copian).
export const SAND_BATCH = {
  name: "MAGI-2 · Sand AI por lote", model: "magi-2", price: 0.05, resolution: "1080p", min: 4, max: 30, refs: 10,
  windows: [24, 72, 168], window: 72,
};

// Lipsync sobre un video ya hecho: video + audio del corte. Precios de WaveSpeed revisados el 12-dic-2026.
export const WAVE_LIPSYNC_MODELS = {
  sync3: {
    name: "Sync Lipsync 3", path: "/api/v3/sync/lipsync-3", prices: { orig: 0.135 }, resolution: "orig", minBill: 1,
    note: "El más fiel en la boca, también con voces cantadas. Mantiene la resolución de tu video.",
  },
  sync2: {
    name: "Sync Lipsync 2 Pro", path: "/api/v3/sync/lipsync-2-pro", prices: { orig: 0.105 }, resolution: "orig", minBill: 1, max: 300, extra: { sync_mode: "cut_off" },
    note: "Muy bueno en planos de cara o medio cuerpo. Mantiene la resolución de tu video.",
  },
  kling: {
    name: "Kling Lipsync", path: "/api/v3/kwaivgi/kling-lipsync/audio-to-video", prices: { orig: 0.03 }, resolution: "orig", minBill: 3, max: 600,
    videoMin: 2, videoMax: 10, minSide: 720, audioBytes: 5_000_000,
    note: "El más económico. Necesita un video de 720p o 1080p que dure entre 2 y 10 segundos.",
  },
  infinitetalk: {
    name: "InfiniteTalk V2V", path: "/api/v3/wavespeed-ai/infinitetalk/video-to-video", prices: { "480p": 0.03, "720p": 0.06 }, resolution: "720p", minBill: 3, max: 600,
    note: "Económico. Sirve para diálogo y para voces cantadas.",
  },
};

// Un solo paso: anima la imagen y sincroniza la boca con el audio del corte (imagen + audio).
export const WAVE_TALK_MODELS = {
  infinitetalk: {
    name: "InfiniteTalk", path: "/api/v3/wavespeed-ai/infinitetalk", prices: { "480p": 0.03, "720p": 0.06 }, resolution: "720p", minBill: 3, max: 600, prompt: true,
    note: "Habla o canta a partir de la imagen. Muy económico. Usa el prompt de video como guía de gestos.",
  },
  seedance: {
    name: "Seedance 2.5 Talking Avatar · ByteDance", path: "/api/v3/bytedance/seedance-2.5/talking-avatar", prices: { "480p": 0.198, "720p": 0.396 }, resolution: "720p", minBill: 4, max: 120, prompt: true,
    note: "Gestos y expresión muy naturales. Procesa hasta 120 segundos de audio. Usa el prompt de video como guía.",
  },
  sync: {
    name: "Sync Lipsync 3 Avatar", path: "/api/v3/sync/lipsync-3/avatar", prices: { orig: 0.135 }, resolution: "orig", minBill: 1, max: 300,
    note: "Boca muy precisa sobre una cara clara y de frente. Mantiene la resolución de la imagen. No usa prompt.",
  },
};
